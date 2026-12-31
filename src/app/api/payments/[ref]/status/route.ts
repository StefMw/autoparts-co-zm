import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Payment status polling for the checkout flow (owner or admin only). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const rl = rateLimit(`pay-status:${clientIp(_req)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const payment = await prisma.payment.findUnique({ where: { ref } });
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  if (payment.userId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    ref: payment.ref,
    status: payment.status,
    method: payment.method,
    amount: payment.amount,
    currency: payment.currency,
    receiptNumber: payment.receiptNumber,
    failureReason: payment.failureReason,
    checkoutUrl: payment.checkoutUrl,
  });
}
