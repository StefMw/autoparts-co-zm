import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listingUsage } from "@/lib/subscriptions";
import { Card, StatusBadge, EmptyState, ButtonLink, Badge, Tabs } from "@/components/ui";
import { ListingRowActions } from "./listing-actions";
import { formatKwacha, priceLabel } from "@/lib/money";
import { Search } from "lucide-react";

export const metadata = { title: "My listings" };

const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "views", label: "Most viewed" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
];

export default async function DashboardListingsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; sort?: string }> }) {
  const { status, q, sort: sortRaw } = await searchParams;
  const sort = SORTS.some((s) => s.key === sortRaw) ? sortRaw! : "newest";
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Seller account required" description="Register as a seller or breaking yard to manage listings." action={<ButtonLink href="/register?role=SELLER">Register as seller</ButtonLink>} />;
  }
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  const isYard = user.role === "BREAKING_YARD";
  // Never render platform-wide data when the profile is unexpectedly missing.
  if (!profileId && user.role !== "ADMIN") {
    return <EmptyState title="Profile incomplete" description="Your seller profile is missing. Contact support@autoparts.co.zm." />;
  }

  const ownership = isYard ? { yardId: profileId } : { sellerId: profileId };
  const searchWhere = q
    ? { OR: [{ title: { contains: q } }, { partNumber: { contains: q } }, { oemNumber: { contains: q } }, { brand: { contains: q } }] }
    : {};
  const where = { ...ownership, ...(status ? { status: status as never } : {}), ...searchWhere };
  const orderBy =
    sort === "oldest" ? { createdAt: "asc" as const }
    : sort === "views" ? { views: "desc" as const }
    : sort === "price-asc" ? { price: "asc" as const }
    : sort === "price-desc" ? { price: "desc" as const }
    : { createdAt: "desc" as const };

  const [products, usage, promos, counts] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      include: { images: { orderBy: { sortOrder: "asc" } }, category: { select: { name: true } }, town: { select: { name: true } }, make: { select: { name: true } }, model: { select: { name: true } } },
    }),
    listingUsage(user.id),
    prisma.promotionProduct.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.product.groupBy({ by: ["status"], where: ownership, _count: true }),
  ]);
  const countFor = (s?: string) => (s ? counts.find((c) => c.status === s)?._count || 0 : counts.reduce((n, c) => n + c._count, 0));

  const buildHref = (key: string) => {
    const params = new URLSearchParams();
    if (key) params.set("status", key);
    if (q) params.set("q", q);
    if (sort !== "newest") params.set("sort", sort);
    const s = params.toString();
    return `/dashboard/listings${s ? `?${s}` : ""}`;
  };
  const tabs = [
    { key: "", label: "All" },
    { key: "ACTIVE", label: "Active" },
    { key: "PENDING_APPROVAL", label: "Pending" },
    { key: "PAUSED", label: "Paused" },
    { key: "SOLD", label: "Sold" },
    { key: "EXPIRED", label: "Expired" },
  ].map((t) => ({ key: t.key, label: t.label, href: buildHref(t.key), count: countFor(t.key || undefined) }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">My listings</h1>
          <p className="text-sm text-ink-500">{countFor("ACTIVE")} active of {usage.limit} allowed on your plan{!usage.canCreate ? " - limit reached" : ""}</p>
        </div>
        <ButtonLink href="/dashboard/listings/new">Post an ad</ButtonLink>
      </div>

      <Tabs tabs={tabs} current={status || ""} />

      <form method="get" className="flex flex-wrap items-center gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
        <div className="relative min-w-0 flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input name="q" defaultValue={q || ""} placeholder="Search your listings by title, part number, OEM or brand..." className="input pl-9" />
        </div>
        <select name="sort" defaultValue={sort} className="input w-auto">
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button type="submit" className="btn-outline">Apply</button>
        {q && <Link href={status ? `/dashboard/listings?status=${status}` : "/dashboard/listings"} className="btn-ghost">Clear</Link>}
      </form>

      {products.length === 0 ? (
        <EmptyState
          title={q ? `No listings match "${q}"` : "No listings here"}
          description={q ? "Try a different search term, or clear the search to see everything." : "Post your first spare part - add photos, set vehicle compatibility and price. Your listing goes live immediately."}
          action={<ButtonLink href="/dashboard/listings/new">Post an ad</ButtonLink>}
        />
      ) : (
        <div className="space-y-3">
          {products.map((p) => (
            <Card key={p.id} className="p-4">
              <div className="flex gap-4">
                <Link href={`/listing/${p.slug}`} className="relative shrink-0">
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0].url} alt={p.title} className="h-24 w-24 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-ink-100 text-xs text-ink-400">No photo</div>
                  )}
                  {p.images.length > 1 && (
                    <span className="absolute bottom-1 right-1 rounded bg-ink-900/70 px-1.5 py-0.5 text-[10px] font-medium text-white">{p.images.length} photos</span>
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/listing/${p.slug}`} className="font-semibold text-ink-900 hover:text-brand-700">{p.title}</Link>
                      <p className="text-xs text-ink-400">
                        {p.category.name}{p.town ? ` · ${p.town.name}` : ""}{p.make ? ` · ${p.make.name}${p.model ? ` ${p.model.name}` : ""}` : ""}
                        {` · posted ${p.createdAt.toLocaleDateString("en-ZM", { day: "numeric", month: "short", year: "numeric" })}`}
                        {p.expiresAt ? ` · expires ${p.expiresAt.toLocaleDateString("en-ZM", { day: "numeric", month: "short" })}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-ink-900">{priceLabel(p.price, p.priceType)}</p>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                    <span>{p.views} views</span>
                    <span>·</span><span>{p.enquiryCount} enquiries</span>
                    <span>·</span><span>{p.favouriteCount} favourites</span>
                    <span>·</span><span>{p.offerCount} offers</span>
                    {p.featuredUntil && p.featuredUntil > new Date() && <Badge tone="brand">Boosted</Badge>}
                    {p.homepageFeaturedUntil && p.homepageFeaturedUntil > new Date() && <Badge tone="amber">Homepage</Badge>}
                  </div>
                  <div className="mt-2.5">
                    <ListingRowActions productId={p.id} status={p.status} promos={promos.map((pr) => ({ code: pr.code, name: pr.name, price: pr.price, durationDays: pr.durationDays }))} />
                  </div>
                </div>
                <Link href={`/dashboard/listings/${p.id}/edit`} className="btn-outline btn-sm h-fit shrink-0">Edit</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
