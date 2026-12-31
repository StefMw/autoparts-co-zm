import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Stat } from "@/components/ui";
import { activePlan } from "@/lib/subscriptions";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Analytics" };

// Seller analytics (spec Part 20.2): listing views, enquiries, favourites and
// inventory performance — all computed from real database records.
export default async function AnalyticsPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  if (!["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Business account required" description="Analytics are available for sellers, breaking yards, mechanics and garages." />;
  }

  const sellerId = user.sellerProfile?.id;
  const yardId = user.yardProfile?.id;
  const mechanicId = user.mechanicProfile?.id;
  const garageId = user.garageProfile?.id;
  const productOwnership = sellerId || yardId
    ? { OR: [...(sellerId ? [{ sellerId }] : []), ...(yardId ? [{ yardId }] : [])] }
    : null;

  if (!productOwnership && !mechanicId && !garageId) {
    return <EmptyState title="Profile incomplete" description="Your business profile is missing. Contact support@autoparts.co.zm." />;
  }

  const since30 = new Date(Date.now() - 30 * 86_400_000);

  type Totals = { _sum: { views: number | null; enquiryCount: number | null }, _count: number };
  const [topProducts, totalsTuple, favCountRaw, offerCountRaw, planRaw] = productOwnership
    ? await Promise.all([
        prisma.product.findMany({
          where: { ...productOwnership, createdAt: { gte: new Date(Date.now() - 365 * 86_400_000) } },
          orderBy: { views: "desc" },
          take: 8,
          select: {
            id: true, title: true, slug: true, status: true, price: true, views: true, enquiryCount: true, stockQty: true, expiresAt: true,
            images: { take: 1, orderBy: { sortOrder: "asc" } },
            _count: { select: { offers: true } },
          },
        }),
        Promise.all([
          prisma.product.aggregate({ where: productOwnership, _sum: { views: true, enquiryCount: true }, _count: true }) as unknown as Totals,
          prisma.product.count({ where: { ...productOwnership, status: "ACTIVE" } }),
          prisma.product.count({ where: { ...productOwnership, status: "SOLD" } }),
        ]),
        // Favourites are polymorphic (targetType/targetId).
        (async () => {
          const ids = await prisma.product.findMany({ where: productOwnership, select: { id: true } });
          return ids.length === 0 ? 0 : prisma.favourite.count({ where: { targetType: "PRODUCT", targetId: { in: ids.map((p) => p.id) } } });
        })(),
        prisma.offer.count({ where: { product: productOwnership, status: { in: ["PENDING", "COUNTERED"] } } }),
        activePlan(user.id, "SELLER"),
      ])
    : [[], [ { _sum: { views: 0, enquiryCount: 0 }, _count: 0 } as Totals, 0, 0 ] as [Totals, number, number], 0, 0, null];

  const [totals, activeCount, soldCount] = totalsTuple;
  const viewsSum = totals._sum.views ?? 0;
  const enquirySum = totals._sum.enquiryCount ?? 0;
  const productCount = totals._count;
  const favCount = favCountRaw ?? 0;
  const offerCount = offerCountRaw ?? 0;
  const conversion = enquirySum > 0 ? Math.round((soldCount / enquirySum) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Analytics</h1>
        <p className="text-sm text-ink-500">How your inventory performs — views, enquiries, favourites and offers across your listings.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total views" value={viewsSum.toLocaleString()} />
        <Stat label="Enquiries received" value={enquirySum.toLocaleString()} />
        <Stat label="Favourites" value={favCount.toLocaleString()} />
        <Stat label="Open offers" value={offerCount.toLocaleString()} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active listings" value={String(activeCount)} />
        <Stat label="Sold" value={String(soldCount)} />
        <Stat label="Enquiry → sale" value={`${conversion}%`} />
        <Stat label="Plan listing limit" value={planRaw ? String(planRaw.listingLimit) : "3 (free)"} />
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Top performing listings</h2>
        <p className="mt-1 text-xs text-ink-400">Ranked by views. Refresh listings that attract interest but have not sold, and consider a boost.</p>
        {topProducts.length === 0 ? (
          <p className="mt-4 text-sm text-ink-400">No listings yet — create your first listing to see analytics.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400">
                  <th className="py-2 pr-3 font-medium">Listing</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Price</th>
                  <th className="py-2 pr-3 font-medium">Views</th>
                  <th className="py-2 pr-3 font-medium">Enquiries</th>
                  <th className="py-2 font-medium">Offers</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((p) => (
                  <tr key={p.id} className="border-b border-ink-100 last:border-0">
                    <td className="max-w-[280px] truncate py-2.5 pr-3 font-medium text-ink-800">{p.title}</td>
                    <td className="py-2.5 pr-3 text-ink-500">{p.status.toLowerCase()}</td>
                    <td className="py-2.5 pr-3">{formatKwacha(p.price)}</td>
                    <td className="py-2.5 pr-3">{p.views.toLocaleString()}</td>
                    <td className="py-2.5 pr-3">{p.enquiryCount.toLocaleString()}</td>
                    <td className="py-2.5">{p._count.offers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="text-xs text-ink-400">
        Inventory performance: {productCount} listings tracked in total. Data updates in real time from actual platform activity.
      </p>
    </div>
  );
}
