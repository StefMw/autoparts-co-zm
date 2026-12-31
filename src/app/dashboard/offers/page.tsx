import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, StatusBadge, Tabs, Pagination } from "@/components/ui";
import { OfferActionsClient } from "./offer-actions-client";
import { formatKwacha, priceLabel } from "@/lib/money";

export const metadata = { title: "Offers received" };

const PER_PAGE = 10;

export default async function OffersPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const { filter = "all", page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Seller account required" />;
  }
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (!profileId && user.role !== "ADMIN") {
    return <EmptyState title="Profile incomplete" description="Your business profile is missing. Contact support@autoparts.co.zm." />;
  }

  const ownership = { product: user.role === "ADMIN" ? {} : { OR: [{ sellerId: profileId }, { yardId: profileId }] } };
  const statusFilter = ["PENDING", "ACCEPTED", "COUNTERED", "REJECTED"].includes(filter) ? filter : undefined;
  const where = { ...ownership, ...(statusFilter ? { status: statusFilter } : {}) };

  const [offers, total, counts] = await Promise.all([
    prisma.offer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        product: { select: { title: true, slug: true, price: true, priceType: true, images: { take: 1, orderBy: { sortOrder: "asc" } } } },
      },
    }),
    prisma.offer.count({ where }),
    prisma.offer.groupBy({ by: ["status"], where: ownership, _count: true }),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const allCount = counts.reduce((n, c) => n + c._count, 0);

  const buyerIds = [...new Set(offers.map((o) => o.buyerId))];
  const buyers = await prisma.user.findMany({
    where: { id: { in: buyerIds } },
    select: { id: true, name: true },
  });
  const buyerName = new Map(buyers.map((b) => [b.id, b.name]));

  const tabs = [
    { key: "all", label: "All", count: allCount },
    { key: "PENDING", label: "Pending", count: countFor("PENDING") },
    { key: "ACCEPTED", label: "Accepted", count: countFor("ACCEPTED") },
    { key: "COUNTERED", label: "Countered", count: countFor("COUNTERED") },
    { key: "REJECTED", label: "Declined", count: countFor("REJECTED") },
  ].map((t) => ({ key: t.key, label: t.label, href: t.key === "all" ? "/dashboard/offers" : `/dashboard/offers?filter=${t.key}`, count: t.count }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Offers</h1>
        <p className="text-sm text-ink-500">Buyer offers on your listings. Accept to mark the item sold, counter to negotiate, or decline.</p>
      </div>

      <Tabs tabs={tabs} current={filter} />

      {offers.length === 0 && (
        <EmptyState title={filter === "all" ? "No offers yet" : "No offers in this view"} description={filter === "all" ? "When buyers make an offer on your listings it appears here. Respond promptly - buyers see pending offers as waiting." : "Switch to the All tab to see every offer you have received."} />
      )}

      <div className="space-y-3">
        {offers.map((o) => (
          <Card key={o.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 gap-3">
                {o.product.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.product.images[0].url} alt={o.product.title} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-ink-900"><a href={`/listing/${o.product.slug}`} className="hover:text-brand-700">{o.product.title}</a></p>
                  <p className="text-xs text-ink-400">List price {priceLabel(o.product.price, o.product.priceType)} · buyer {buyerName.get(o.buyerId) || "buyer"} · {o.createdAt.toDateString()}</p>
                  {o.message && <p className="mt-1.5 rounded bg-ink-50 p-2 text-sm text-ink-600">"{o.message}"</p>}
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-ink-900">{formatKwacha(o.amount)}</p>
                <StatusBadge status={o.status} />
                {o.counterAmount && <p className="text-xs text-ink-400">counter: {formatKwacha(o.counterAmount)}</p>}
              </div>
            </div>
            {o.status === "PENDING" && (
              <div className="mt-3"><OfferActionsClient offerId={o.id} /></div>
            )}
          </Card>
        ))}
      </div>

      {total > PER_PAGE && (
        <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/dashboard/offers" query={{ filter: statusFilter ? filter : undefined }} />
      )}
    </div>
  );
}
