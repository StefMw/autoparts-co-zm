import { NextResponse } from "next/server";
import { trackImpression } from "@/lib/ads";
import { prisma } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/rate-limit";

// Impression beacon for banners rotated client-side inside a placement.
// Rate-limited per IP; only counts campaigns that are currently ACTIVE.
export async function POST(req: Request) {
  const limiter = rateLimit(`adimp:${clientIp(req)}`, 120, 60_000);
  if (!limiter.ok) return NextResponse.json({ ok: false }, { status: 429 });
  try {
    const body = (await req.json()) as { campaignId?: string };
    if (!body.campaignId || !/^[a-z0-9]{10,40}$/i.test(body.campaignId)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const campaign = await prisma.adCampaign.findUnique({
      where: { id: body.campaignId },
      select: { status: true, endAt: true },
    });
    if (!campaign || campaign.status !== "ACTIVE" || campaign.endAt < new Date()) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }
    await trackImpression(body.campaignId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
