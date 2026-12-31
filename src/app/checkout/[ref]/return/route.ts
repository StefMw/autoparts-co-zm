import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPaymentServerSide } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * Return URL after a provider-hosted checkout (live card flow).
 * SECURITY: redirect parameters are NEVER trusted as proof of payment.
 * We ask the provider's API server-side; the customer is sent to the
 * processing screen, which polls the verified status.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const payment = await prisma.payment.findUnique({ where: { ref } });
  if (payment && payment.provider !== "MANUAL") {
    // Server-side verification; result surfaces on the processing screen.
    await verifyPaymentServerSide(payment.id, "hosted-return").catch(() => {});
  }
  return NextResponse.redirect(new URL(`/checkout/${ref}/processing`, _req.url));
}
