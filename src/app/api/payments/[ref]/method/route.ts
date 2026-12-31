import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { routeAndCharge, normalizeZmPhone } from "@/lib/payments";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import type { PaymentMethod } from "@prisma/client";

export const dynamic = "force-dynamic";

/**
 * Method selection from the checkout page: routes the payment through
 * the platform's routing engine to the selected provider. The browser
 * never talks to a gateway directly (task 35A).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const rl = rateLimit(`pay-method:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Too many attempts, please wait a moment." }, { status: 429 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const payment = await prisma.payment.findUnique({ where: { ref } });
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  if (payment.userId !== user.id && user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { method?: string; phone?: string };
  const method = body.method as PaymentMethod;
  if (!method) return NextResponse.json({ error: "Select a payment method" }, { status: 400 });

  let phone: string | undefined;
  if (method === "AIRTEL_MONEY" || method === "MTN_MOMO" || method === "ZAMTEL_KWACHA") {
    if (!body.phone) return NextResponse.json({ error: "Enter your mobile money number" }, { status: 400 });
    const normalized = normalizeZmPhone(body.phone);
    if (!normalized) {
      return NextResponse.json({ error: "Enter a valid Zambian mobile number (e.g. 0977 123 456)" }, { status: 400 });
    }
    // The selected network must match the chosen wallet (routing integrity).
    if (normalized.network !== method) {
      return NextResponse.json({ error: `That number is a ${normalized.network.replace("_", " ").toLowerCase()} number. Choose the matching wallet or correct the number.` }, { status: 400 });
    }
    phone = normalized.msisdn;
  }

  const result = await routeAndCharge(payment.id, method, phone);
  const fresh = await prisma.payment.findUnique({ where: { id: payment.id } });
  return NextResponse.json({
    ok: result.ok,
    error: result.error,
    manual: result.manual || false,
    instructions: result.instructions,
    status: fresh?.status,
    checkoutUrl: fresh?.checkoutUrl,
    method: fresh?.method,
  });
}
