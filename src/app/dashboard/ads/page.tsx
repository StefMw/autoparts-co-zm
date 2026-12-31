import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, StatusBadge, Badge } from "@/components/ui";
import { CampaignForm } from "./campaign-form";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Advertising" };

export default async function AdvertiserDashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [placements, campaigns] = await Promise.all([
    prisma.adPlacement.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.adCampaign.findMany({
      where: { advertiserId: user.id },
      orderBy: { createdAt: "desc" },
      include: { placement: { select: { name: true } } },
    }),
  ]);

  const totals = campaigns.reduce(
    (acc, c) => ({ impressions: acc.impressions + c.impressions, clicks: acc.clicks + c.clicks, budget: acc.budget + (c.budget || 0) }),
    { impressions: 0, clicks: 0, budget: 0 }
  );
  const ctr = totals.impressions > 0 ? ((totals.clicks / totals.impressions) * 100).toFixed(2) : "0";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Advertising</h1>
        <p className="text-sm text-ink-500">Reach buyers across Zambia - homepage banners, search results, category and directory placements.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-sm text-ink-500">Impressions</p><p className="text-2xl font-bold">{totals.impressions.toLocaleString()}</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">Clicks</p><p className="text-2xl font-bold">{totals.clicks.toLocaleString()}</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">CTR</p><p className="text-2xl font-bold">{ctr}%</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">Total budget</p><p className="text-2xl font-bold">{formatKwacha(totals.budget)}</p></Card>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Create a campaign</h2>
        <div className="mt-4"><CampaignForm placements={placements} /></div>
      </Card>

      <div>
        <h2 className="text-lg font-semibold text-ink-900">My campaigns</h2>
        <div className="mt-3 space-y-3">
          {campaigns.map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink-900">{c.name}</p>
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-ink-400">
                  {c.placement.name} · {c.startAt.toDateString()} → {c.endAt.toDateString()} · budget {formatKwacha(c.budget || 0)}
                </p>
                {c.rejectReason && <p className="text-xs text-red-600">Rejected: {c.rejectReason}</p>}
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div><p className="text-xs text-ink-400">Impressions</p><p className="font-bold">{c.impressions.toLocaleString()}</p></div>
                <div><p className="text-xs text-ink-400">Clicks</p><p className="font-bold">{c.clicks.toLocaleString()}</p></div>
              </div>
            </Card>
          ))}
          {campaigns.length === 0 && <Card className="p-6 text-center text-sm text-ink-400">No campaigns yet - create your first above.</Card>}
        </div>
      </div>
    </div>
  );
}
