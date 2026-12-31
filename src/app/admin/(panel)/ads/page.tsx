import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";
import { AdminActionButtons } from "../admin-ui";
import { adminCampaignDecisionAction } from "../actions";
import { PlacementRow, AdsenseGlobalCard } from "./placement-row";
import { formatKwacha } from "@/lib/money";
import { getSetting } from "@/lib/settings";

export const metadata = { title: "Admin - Advertising" };

export default async function AdminAdsPage() {
  const [campaigns, placements] = await Promise.all([
    prisma.adCampaign.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: { advertiser: { select: { name: true, email: true } }, placement: { select: { name: true } } },
    }),
    prisma.adPlacement.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Advertising network</h1>
        <p className="text-sm text-ink-500">Approve campaigns, monitor performance and manage placement pricing.</p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Placements, pricing &amp; rotation</h2>
        <div className="mt-3 space-y-2">
          {placements.map((p) => (
            <PlacementRow
              key={p.id}
              placement={{
                id: p.id, code: p.code, name: p.name, priceWeekly: p.priceWeekly, widthHint: p.widthHint, active: p.active,
                rotationMode: p.rotationMode, rotationSeconds: p.rotationSeconds,
                adsenseEnabled: p.adsenseEnabled, adsenseUnitId: p.adsenseUnitId, adsenseDevices: p.adsenseDevices,
              }}
            />
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Google AdSense</h2>
        <div className="mt-3">
          <AdsenseGlobalCard
            enabled={await getSetting<boolean>("adsense.enabled", false)}
            publisherId={await getSetting<string>("adsense.publisher_id", "")}
          />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Campaigns</h2>
        <div className="mt-3 space-y-3">
          {campaigns.map((c) => (
            <div key={c.id} className="rounded-lg border border-ink-100 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex gap-3">
                  {c.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.imageUrl} alt="" className="h-16 w-28 rounded-lg border border-ink-200 object-cover" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink-900">{c.name}</p>
                      <Badge tone={c.status === "ACTIVE" ? "green" : c.status === "PENDING_REVIEW" || c.status === "DRAFT" ? "amber" : "gray"}>{c.status.replace(/_/g, " ").toLowerCase()}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-400">
                      {c.placement.name} · {c.advertiser.name} ({c.advertiser.email}) · {c.startAt.toDateString()} → {c.endAt.toDateString()} · budget {formatKwacha(c.budget || 0)}
                    </p>
                    <p className="text-xs text-ink-400">{c.impressions.toLocaleString()} impressions · {c.clicks.toLocaleString()} clicks{c.linkUrl ? ` · ${c.linkUrl}` : ""}</p>
                    {c.rejectReason && <p className="text-xs text-red-600">Rejected: {c.rejectReason}</p>}
                  </div>
                </div>
                <AdminActionButtons
                  actions={
                    c.status === "PENDING_REVIEW"
                      ? [
                          { label: "Approve", kind: "campaign", args: [c.id, "APPROVE"] },
                          { label: "Reject", kind: "campaign", args: [c.id, "REJECT", "Creative does not meet advertising guidelines"], tone: "danger" },
                        ]
                      : c.status === "ACTIVE"
                        ? [{ label: "Suspend", kind: "campaign", args: [c.id, "SUSPEND", "Paused by admin"], tone: "outline" }]
                        : [{ label: "Approve", kind: "campaign", args: [c.id, "APPROVE"] }]
                  }
                />
              </div>
            </div>
          ))}
          {campaigns.length === 0 && <p className="text-sm text-ink-400">No campaigns yet.</p>}
        </div>
      </Card>
    </div>
  );
}
