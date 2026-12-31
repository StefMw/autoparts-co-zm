import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { RequestStatus } from "@prisma/client";
import { Card, StatusBadge, EmptyState, ButtonLink, Badge, Stars, Tabs, Pagination } from "@/components/ui";
import { markRequestFulfilledAction, closePartsRequestAction } from "@/app/actions/requests";
import { QuoteRespondButtons } from "./quote-respond-buttons";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "My requests" };

const PER_PAGE = 8;

export default async function MyRequestsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const { filter = "all", page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const user = await getCurrentUser();
  if (!user) return null;

  const statusFilter = ["OPEN", "QUOTED", "FULFILLED", "CLOSED", "CANCELLED"].includes(filter) ? (filter as RequestStatus) : undefined;
  // Requests with quotations at any stage are addressable from the Quoted tab.
  const where = {
    buyerId: user.id,
    ...(statusFilter === "QUOTED"
      ? { status: { in: ["OPEN", "QUOTED"] as RequestStatus[] }, quotations: { some: {} } }
      : statusFilter ? { status: statusFilter } : {}),
  };

  const [requests, total, counts] = await Promise.all([
    prisma.partsRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        town: { select: { name: true } },
        quotations: {
          orderBy: { price: "asc" },
          include: {
            seller: { select: { businessName: true, slug: true, ratingAvg: true, ratingCount: true, isVerified: true, town: { select: { name: true } } } },
            yard: { select: { name: true, slug: true, ratingAvg: true, ratingCount: true, isVerified: true, town: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.partsRequest.count({ where }),
    prisma.partsRequest.groupBy({ by: ["status"], where: { buyerId: user.id }, _count: true }),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const allCount = counts.reduce((n, c) => n + c._count, 0);

  const tabs = [
    { key: "all", label: "All", count: allCount },
    { key: "OPEN", label: "Open", count: countFor("OPEN") },
    { key: "QUOTED", label: "Quoted", count: countFor("QUOTED") },
    { key: "FULFILLED", label: "Fulfilled", count: countFor("FULFILLED") },
    { key: "CLOSED", label: "Closed", count: countFor("CLOSED") + countFor("CANCELLED") },
  ].map((t) => ({ key: t.key, label: t.label, href: t.key === "all" ? "/dashboard/my-requests" : `/dashboard/my-requests?filter=${t.key}`, count: t.count }));

  async function close(fd: FormData) {
    "use server";
    await closePartsRequestAction(String(fd.get("requestId")));
  }
  async function fulfil(fd: FormData) {
    "use server";
    await markRequestFulfilledAction(String(fd.get("requestId")));
  }

  const respondableCount = (rq: (typeof requests)[number]) =>
    ["OPEN", "QUOTED"].includes(rq.status) ? rq.quotations.filter((q) => q.status === "SUBMITTED").length : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">My parts requests</h1>
          <p className="text-sm text-ink-500">Compare the quotations suppliers submitted against each request.</p>
        </div>
        <ButtonLink href="/request-a-part">New request</ButtonLink>
      </div>

      <Tabs tabs={tabs} current={filter} />

      {requests.length === 0 && (
        <EmptyState
          title="No requests yet"
          description="Submit one request describing the part and your vehicle - relevant suppliers countrywide will receive it and quote."
          action={<ButtonLink href="/request-a-part">Request a part</ButtonLink>}
        />
      )}

      {requests.map((r) => (
        <Card key={r.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-ink-900">{r.title}</h2>
              <p className="mt-0.5 text-xs text-ink-400">{r.ref} · {r.town?.name || "Zambia"} · submitted {r.createdAt.toDateString()} · closes {r.closesAt?.toDateString()}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={r.status} />
              {r.status === "OPEN" && (
                <form action={close}><input type="hidden" name="requestId" value={r.id} /><button className="btn-ghost btn-sm">Close</button></form>
              )}
              {r.status === "OPEN" && r.quotations.length > 0 && (
                <form action={fulfil}><input type="hidden" name="requestId" value={r.id} /><button className="btn-outline btn-sm">Mark fulfilled</button></form>
              )}
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">{r.description}</p>

          {r.quotations.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-ink-800">{r.quotations.length} quotation{r.quotations.length === 1 ? "" : "s"} - sorted by price</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400">
                      <th className="py-2 pr-3 font-medium">Supplier</th>
                      <th className="py-2 pr-3 font-medium">Price</th>
                      <th className="py-2 pr-3 font-medium">Condition</th>
                      <th className="py-2 pr-3 font-medium">Lead time</th>
                      <th className="py-2 pr-3 font-medium">Delivery</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.quotations.map((q) => {
                      const sname = q.seller?.businessName ?? q.yard?.name ?? "supplier";
                      const respondable = q.status === "SUBMITTED" && ["OPEN", "QUOTED"].includes(r.status);
                      return (
                        <tr key={q.id} className="border-b border-ink-100 last:border-0">
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-ink-800">{sname}</p>
                            <p className="text-xs text-ink-400">{q.seller?.town?.name || q.yard?.town?.name}</p>
                            {q.seller && <div className="mt-0.5"><Stars rating={q.seller.ratingAvg} count={q.seller.ratingCount} size={11} /></div>}
                            {(q.seller?.isVerified || q.yard?.isVerified) && <Badge tone="blue" className="mt-1">Verified</Badge>}
                          </td>
                          <td className="py-2.5 pr-3 font-bold text-ink-900">{formatKwacha(q.price)}</td>
                          <td className="py-2.5 pr-3 text-ink-600">{q.partState?.replace("_", " ").toLowerCase() || "-"}</td>
                          <td className="py-2.5 pr-3 text-ink-600">{q.leadTimeDays ? `${q.leadTimeDays} days` : "-"}</td>
                          <td className="py-2.5 pr-3 text-ink-600">{q.deliveryNote || "-"}</td>
                          <td className="py-2.5">
                            <StatusBadge status={q.status} />
                            {respondable && (
                              <div className="mt-1.5"><QuoteRespondButtons quotationId={q.id} /></div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {r.quotations.length > 0 && respondableCount(r) > 0 && (
                <p className="mt-2 text-xs text-ink-400">
                  Accept the best quotation - the supplier is notified instantly and the other quotations are declined automatically.
                </p>
              )}
            </div>
          )}
          {r.quotations.length === 0 && r.status === "OPEN" && (
            <p className="mt-3 text-sm text-ink-400">No quotations yet - suppliers usually respond within hours. Urgent requests are prioritised.</p>
          )}
        </Card>
      ))}

      {total > PER_PAGE && (
        <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/dashboard/my-requests" query={{ filter: statusFilter ? filter : undefined }} />
      )}
    </div>
  );
}
