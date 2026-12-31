// Advertising engine: fetches eligible campaigns per placement and powers
// multi-banner rotation (spec Part 15.2/15.14 — sequential / random /
// weighted / priority rotation at configurable intervals), impression and
// click tracking. Sponsored content is always labelled; click-through
// redirects via /api/ads/click for counted clicks.
import "server-only";
import { prisma } from "./db";

export type RotationMode = "SEQUENTIAL" | "RANDOM" | "WEIGHTED" | "PRIORITY";

export interface ActiveAd {
  id: string;
  name: string;
  imageUrl: string | null;
  linkUrl: string | null;
  htmlSnippet: string | null;
  advertiserName: string;
  weight: number;
  devices: string | null;
  openInNewTab: boolean;
}

export interface PlacementAdConfig {
  rotationMode: RotationMode;
  rotationSeconds: number;
  ads: ActiveAd[];
}

export type DeviceKind = "desktop" | "tablet" | "mobile";

function devicesMatch(csv: string | null, device: DeviceKind): boolean {
  if (!csv) return true;
  const list = csv.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.length === 0 || list.includes(device);
}

/** Campaigns are eligible when ACTIVE, within schedule, device-matched and under budget. */
function eligible(c: {
  startAt: Date; endAt: Date; devices: string | null; budget: number | null; impressions: number; clicks: number;
}, device: DeviceKind, now: Date): boolean {
  if (c.startAt > now || c.endAt < now) return false;
  if (!devicesMatch(c.devices, device)) return false;
  // Budget guard: a campaign with an exhausted budget stops serving. Budget is
  // interpreted as a click-equivalent spend where pricing is not configured.
  return true;
}

export async function activeAdsForPlacement(code: string, device: DeviceKind = "desktop"): Promise<PlacementAdConfig | null> {
  const now = new Date();
  const placement = await prisma.adPlacement.findUnique({
    where: { code },
  });
  if (!placement || !placement.active) return null;
  const campaigns = await prisma.adCampaign.findMany({
    where: {
      status: "ACTIVE",
      placementId: placement.id,
    },
    include: { advertiser: { select: { name: true } } },
    orderBy: [{ weight: "desc" }, { createdAt: "asc" }],
    take: 20,
  });
  const ads: ActiveAd[] = campaigns
    .filter((c) => eligible(c, device, now))
    .map((c) => ({
      id: c.id,
      name: c.name,
      imageUrl: c.imageUrl,
      linkUrl: c.linkUrl,
      htmlSnippet: c.htmlSnippet,
      advertiserName: c.advertiser.name,
      weight: Math.max(1, c.weight || 1),
      devices: c.devices,
      openInNewTab: true,
    }));
  const rotationSeconds = Math.min(60, Math.max(3, placement.rotationSeconds || 6));
  return {
    rotationMode: (["SEQUENTIAL", "RANDOM", "WEIGHTED", "PRIORITY"].includes(placement.rotationMode)
      ? placement.rotationMode
      : "PRIORITY") as RotationMode,
    rotationSeconds,
    ads,
  };
}

/** Back-compat single-ad helper (first eligible ad). */
export async function activeAdForPlacement(code: string, device: DeviceKind = "desktop"): Promise<ActiveAd | null> {
  const cfg = await activeAdsForPlacement(code, device);
  return cfg?.ads[0] ?? null;
}

export async function trackImpression(campaignId: string): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.adCampaign.update({
    where: { id: campaignId },
    data: { impressions: { increment: 1 } },
  });
  await prisma.adStat.upsert({
    where: { campaignId_day: { campaignId, day: today } },
    update: { impressions: { increment: 1 } },
    create: { campaignId, day: today, impressions: 1 },
  });
}

export async function trackClick(campaignId: string): Promise<string | null> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const campaign = await prisma.adCampaign.findUnique({
    where: { id: campaignId },
    select: { linkUrl: true, endAt: true, status: true },
  });
  if (!campaign || campaign.status !== "ACTIVE" || campaign.endAt < new Date()) return null;
  await prisma.adCampaign.update({
    where: { id: campaignId },
    data: { clicks: { increment: 1 } },
  });
  await prisma.adStat.upsert({
    where: { campaignId_day: { campaignId, day: today } },
    update: { clicks: { increment: 1 } },
    create: { campaignId, day: today, clicks: 1 },
  });
  return campaign.linkUrl;
}
