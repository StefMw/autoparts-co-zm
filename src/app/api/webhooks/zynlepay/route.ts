import { NextRequest, NextResponse } from "next/server";
import { processProviderWebhook } from "@/lib/payments";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * ZynlePay webhook receiver.
 * Signature: "X-Zynle-Signature" header = HMAC-SHA256(rawBody, secret).
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`hook-zp:${clientIp(req)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const raw = await req.text();
  const signature = req.headers.get("x-zynle-signature") || req.headers.get("x-signature");
  let eventType = "unknown";
  try {
    eventType = String(JSON.parse(raw).event || "unknown");
  } catch {
    /* invalid payload - signature check below still runs */
  }
  const result = await processProviderWebhook("ZYNLEPAY", raw, signature, eventType);
  if (!result.ok && result.status === 401) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }
  return NextResponse.json({ received: true, duplicate: result.duplicate || false });
}
