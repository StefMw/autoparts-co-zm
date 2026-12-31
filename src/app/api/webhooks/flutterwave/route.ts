import { NextRequest, NextResponse } from "next/server";
import { processProviderWebhook } from "@/lib/payments";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Flutterwave webhook receiver.
 * Signature: "verif-hash" header = md5(rawBody + secretHash) - validated
 * against the encrypted webhook secret before ANY processing.
 */
export async function POST(req: NextRequest) {
  const rl = rateLimit(`hook-fw:${clientIp(req)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const raw = await req.text();
  const signature = req.headers.get("verif-hash") || req.headers.get("x-verif-signature");
  let eventType = "unknown";
  try {
    eventType = String(JSON.parse(raw).event || "unknown");
  } catch {
    /* invalid payload - signature check below still runs */
  }
  const result = await processProviderWebhook("FLUTTERWAVE", raw, signature, eventType);
  if (!result.ok && result.status === 401) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }
  return NextResponse.json({ received: true, duplicate: result.duplicate || false });
}
