import { NextRequest, NextResponse } from "next/server";
import { tick } from "@/lib/email/worker";

export const dynamic = "force-dynamic";

/**
 * Cron heartbeat: runs the email queue, payment expiry and scheduled scans. The instrumentation interval calls
 * the same tick(); this route exists as an external trigger for
 * platforms that run cron jobs (e.g. Vercel Cron) - protect it with
 * CRON_SECRET in production.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  // Fail CLOSED in production: an unauthenticated tick endpoint would let
  // anyone drive the background worker (payment retries, emails, reconciliation).
  if (!secret) {
    if (process.env.NODE_ENV === "production" && process.env.AP_ALLOW_DEV_CRON !== "1") {
      return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 403 });
    }
  } else {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await tick();
  return NextResponse.json({ ok: true, tickedAt: new Date().toISOString() });
}

export const POST = GET;
