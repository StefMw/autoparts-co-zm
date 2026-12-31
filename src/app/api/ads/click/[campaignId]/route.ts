import { NextResponse } from "next/server";
import { trackClick } from "@/lib/ads";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export async function GET(req: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  // Rate-limit + dedupe click inflation per IP (spec Part 15.5: track clicks safely).
  const limiter = rateLimit(`adclick:${clientIp(req)}`, 30, 60_000);
  if (!limiter.ok) {
    return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
  }
  const { campaignId } = await params;
  const target = await trackClick(campaignId);
  // Only http(s) destinations are allowed through the redirector.
  if (target && /^https?:\/\//i.test(target)) {
    return NextResponse.redirect(target);
  }
  if (target && target.startsWith("/")) {
    return NextResponse.redirect(new URL(target, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
  }
  return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
}
