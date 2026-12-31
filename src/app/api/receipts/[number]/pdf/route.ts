import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { methodLabel } from "@/lib/payments";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fs from "fs";
import path from "path";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const NAVY = rgb(0.06, 0.09, 0.16);
const ORANGE = rgb(0.92, 0.35, 0.05);
const INK = rgb(0.28, 0.31, 0.36);
const MUTED = rgb(0.45, 0.5, 0.56);
const LIGHT = rgb(0.96, 0.97, 0.98);

/**
 * pdf-lib standard fonts are WinAnsi: characters outside Latin-1 (emoji,
 * CJK, smart quotes) throw. Sanitise every user-controlled string.
 */
function latin1(input: string): string {
  return String(input ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

/** Branded PDF receipt. Customer-facing: shows the payment METHOD, never the gateway. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const rl = rateLimit(`pdf:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const payment = await prisma.payment.findFirst({
    where: { OR: [{ receiptNumber: number }, { ref: number }] },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!payment) return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  if (payment.userId !== user.id && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const meta = (() => {
    try { return JSON.parse(payment.meta || "{}") as Record<string, unknown>; } catch { return {}; }
  })();

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Header band
  page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: NAVY });
  // Logo (white variant - the header band is navy)
  try {
    const logoPath = path.join(process.cwd(), "public", "logo-white.png");
    if (fs.existsSync(logoPath)) {
      const logo = await pdf.embedPng(fs.readFileSync(logoPath));
      const w = 150;
      const h = (logo.height / logo.width) * w;
      page.drawImage(logo, { x: 45, y: 790 - h / 2 - 8, width: w, height: Math.min(h, 46) });
    }
  } catch {
    /* logo optional */
  }
  page.drawText("PAYMENT RECEIPT", { x: 45, y: 736, size: 9, font: bold, color: rgb(0.75, 0.78, 0.83) });
  page.drawText("ZAMBIA'S AUTOMOTIVE MARKETPLACE", { x: 595.28 - 45 - 168, y: 800, size: 7.5, font, color: rgb(0.75, 0.78, 0.83) });

  // Success chip
  const success = payment.status === "SUCCESSFUL" || payment.status === "COMPLETED";
  page.drawRectangle({ x: 440, y: 745, width: 110, height: 26, color: success ? rgb(0.87, 0.94, 0.87) : rgb(0.99, 0.93, 0.79) });
  page.drawText(success ? "PAID" : "PROCESSING", { x: 440 + (success ? 40 : 32), y: 753, size: 10, font: bold, color: success ? rgb(0.1, 0.42, 0.18) : rgb(0.6, 0.4, 0.03) });

  // Title
  page.drawText(latin1(payment.receiptNumber || payment.ref), { x: 45, y: 715, size: 16, font: bold, color: NAVY });
  page.drawText(`Issued ${(payment.verifiedAt || payment.createdAt).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" })}`, { x: 45, y: 700, size: 9, font, color: MUTED });

  // Amount banner
  page.drawRectangle({ x: 45, y: 640, width: 505, height: 44, color: LIGHT });
  page.drawText("Amount paid", { x: 60, y: 666, size: 8.5, font, color: MUTED });
  page.drawText(`${formatKwacha(payment.amount)} ${payment.currency}`, { x: 60, y: 648, size: 14, font: bold, color: NAVY });
  page.drawText(`Method: ${methodLabel(payment.method)}${meta.card_last4 ? ` (${meta.card_brand || "Card"} ...${meta.card_last4})` : ""}`, { x: 320, y: 648, size: 10, font, color: INK });

  // Fields
  const rows: [string, string][] = [
    ["Description", PURPOSE_LABELS[payment.purpose] || payment.purpose],
    ["Payment reference", payment.ref],
    ["Payment method", methodLabel(payment.method)],
    ["Payment status", success ? "Successful" : payment.status.replaceAll("_", " ").toLowerCase()],
    ["Customer", `${payment.customerName || payment.user.name} (${payment.customerEmail || payment.user.email})`],
    ["Order / subscription reference", String(meta.planId || meta.bookingId || meta.productId || meta.campaignId || meta.sellerId || payment.purposeRef || "-").slice(0, 40)],
  ];
  let y = 605;
  for (const [k, v] of rows) {
    page.drawRectangle({ x: 45, y: y - 8, width: 505, height: 26, color: rgb(1, 1, 1), borderColor: rgb(0.89, 0.91, 0.94), borderWidth: 0.7 });
    page.drawText(k, { x: 58, y: y + 2, size: 8.5, font, color: MUTED });
    page.drawText(latin1(String(v)).slice(0, 70), { x: 250, y: y + 2, size: 9.5, font: bold, color: NAVY });
    y -= 28;
  }

  // Footer
  page.drawText("Thank you for your payment. This receipt confirms funds verified by our payment system.", { x: 45, y: y - 12, size: 8.5, font, color: INK });
  page.drawText("Questions? Contact billing@autoparts.co.zm  |  Autoparts.co.zm Ltd, Lusaka, Zambia  |  Currency: Zambian Kwacha (ZMW)", { x: 45, y: y - 26, size: 8, font, color: MUTED });
  page.drawText("For customer-facing records, the payment method describes how you paid. The processing gateway is recorded internally for reconciliation.", { x: 45, y: y - 40, size: 7.2, font, color: MUTED });
  page.drawRectangle({ x: 45, y: 40, width: 505, height: 3, color: ORANGE });

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="receipt-${payment.receiptNumber || payment.ref}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
