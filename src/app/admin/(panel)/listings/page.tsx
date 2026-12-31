import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, StatusBadge } from "@/components/ui";
import { AdminActionButtons } from "../admin-ui";
import { formatKwacha, priceLabel } from "@/lib/money";

export const metadata = { title: "Admin - Listings" };

export default async function AdminListingsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status = "ACTIVE", q } = await searchParams;

  const products = await prisma.product.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(q ? { title: { contains: q } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      images: { take: 1, orderBy: { sortOrder: "asc" } },
      category: { select: { name: true } },
      town: { select: { name: true } },
      seller: { select: { businessName: true, isVerified: true } },
      yard: { select: { name: true, isVerified: true } },
      make: { select: { name: true } },
      model: { select: { name: true } },
    },
  });

  const counts = Object.fromEntries(
    await Promise.all(
      ["ACTIVE", "PENDING_APPROVAL", "PAUSED", "SOLD", "EXPIRED", "REJECTED"].map(async (s) => [s, await prisma.product.count({ where: { status: s as never } })])
    )
  ) as Record<string, number>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink-900">Listings moderation</h1>
        <form className="flex gap-2" action="/admin/listings">
          <input type="hidden" name="status" value={status} />
          <input name="q" defaultValue={q} placeholder="Search titles…" className="input w-56" />
          <button className="btn-primary btn-sm">Search</button>
        </form>
      </div>

      <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-ink-200">
        {Object.entries(counts).map(([s, n]) => (
          <Link key={s} href={`/admin/listings?status=${s}`} className={`whitespace-nowrap border-b-2 -mb-px px-3 py-2 text-sm font-medium ${status === s ? "border-brand-600 text-brand-700" : "border-transparent text-ink-500"}`}>
            {s.replace("_", " ")} ({n})
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {products.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex gap-3">
                {p.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.images[0].url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/listing/${p.slug}`} className="font-semibold text-ink-900 hover:text-brand-700">{p.title}</Link>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    {p.category.name}{p.make ? ` · ${p.make.name}${p.model ? ` ${p.model.name}` : ""}` : ""}{p.town ? ` · ${p.town.name}` : ""} · {priceLabel(p.price, p.priceType)} · posted {p.createdAt.toDateString()}
                  </p>
                  <p className="text-xs text-ink-400">
                    {p.seller ? `Seller: ${p.seller.businessName}${p.seller.isVerified ? " verified" : ""}` : p.yard ? `Yard: ${p.yard.name}${p.yard.isVerified ? " verified" : ""}` : ""}
                  </p>
                </div>
              </div>
              <AdminActionButtons
                actions={
                  p.status === "PENDING_APPROVAL"
                    ? [
                        { label: "Approve", kind: "moderateListing", args: [p.id, "APPROVE"] },
                        { label: "Reject", kind: "moderateListing", args: [p.id, "REJECT", "Does not meet listing guidelines"], tone: "danger" },
                      ]
                    : p.status === "ACTIVE"
                      ? [
                          { label: "Feature 7d", kind: "moderateListing", args: [p.id, "FEATURE"] },
                          { label: "Remove", kind: "moderateListing", args: [p.id, "REMOVE", "Removed by moderation"], tone: "danger", confirmText: "Remove this listing?" },
                        ]
                      : [{ label: "Approve", kind: "moderateListing", args: [p.id, "APPROVE"] }]
                }
              />
            </div>
          </Card>
        ))}
        {products.length === 0 && <Card className="p-6 text-center text-sm text-ink-400">No listings in this state.</Card>}
      </div>
    </div>
  );
}
