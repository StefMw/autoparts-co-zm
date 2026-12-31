// Ad slot: renders paid campaigns via the rotation engine (labelled
// "Sponsored"), Google AdSense as a SEPARATE source (never inside the same
// rotating carousel — spec Part 15.8), or a subtle house placeholder.
// Paid advertiser commitments are never displaced by AdSense (Part 15.9):
// rotator first, AdSense fallback, house banner last.
import { activeAdsForPlacement, trackImpression } from "@/lib/ads";
import { getSetting } from "@/lib/settings";
import { sanitizeAdHtml } from "@/lib/sanitize";
import { AdsenseSlot } from "./adsense-slot";
import { BannerRotator } from "./banner-rotator";

export async function AdSlot({
  placement,
  className,
  heightClass = "h-[110px]",
  device = "desktop",
}: {
  placement: string;
  className?: string;
  heightClass?: string;
  device?: "desktop" | "tablet" | "mobile";
}) {
  let cfg = null;
  try {
    cfg = await activeAdsForPlacement(placement, device);
  } catch {
    cfg = null;
  }

  const ads = (cfg?.ads ?? []).map((a) => ({
    ...a,
    htmlSnippet: a.htmlSnippet ? sanitizeAdHtml(a.htmlSnippet) : null,
  }));

  if (ads.length > 0) {
    try {
      await trackImpression(ads[0].id);
    } catch {
      /* tracking must never break rendering */
    }
    return (
      <BannerRotator
        ads={ads}
        mode={cfg!.rotationMode}
        seconds={cfg!.rotationSeconds}
        heightClass={heightClass}
        className={className}
      />
    );
  }

  // No paid campaign committed to this placement: AdSense may fill it when
  // enabled for this placement + globally (its own compliant loading).
  const adsenseEnabled = await getSetting<boolean>("adsense.enabled", false);
  if (adsenseEnabled) {
    const { prisma } = await import("@/lib/db");
    const p = await prisma.adPlacement.findUnique({
      where: { code: placement },
      select: { adsenseEnabled: true, adsenseUnitId: true, adsenseDevices: true },
    });
    const deviceOk = !p?.adsenseDevices || p.adsenseDevices.split(",").map((s) => s.trim()).includes(device);
    if (p?.adsenseEnabled && p.adsenseUnitId && deviceOk) {
      const publisherId = await getSetting<string>("adsense.publisher_id", "");
      if (publisherId) {
        return (
          <AdsenseSlot
            placement={placement}
            unitId={p.adsenseUnitId}
            publisherId={publisherId}
            device={device}
            className={className}
            heightClass={heightClass}
          />
        );
      }
    }
  }

  return (
    <div className={`flex ${heightClass} items-center justify-center rounded-xl border border-dashed border-ink-200 bg-white/60 text-xs text-ink-400 ${className || ""}`}>
      <a href="/pricing#advertising" className="hover:text-brand-700">Advertise here - reach buyers across Zambia</a>
    </div>
  );
}
