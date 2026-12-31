import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { leadBalance } from "@/lib/fulfil";
import type { Prisma } from "@prisma/client";
import { Card, Badge, ButtonLink, EmptyState, Stat, Tabs, Pagination } from "@/components/ui";
import { QuoteDialog } from "./quote-dialog";
import { Coins } from "lucide-react";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Parts requests - lead feed" };

const CLOSED_STATUSES = ["FULFILLED", "CLOSED", "CANCELLED"] as ("FULFILLED" | "CLOSED" | "CANCELLED")[];

export default async function SupplierRequestsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const { filter = "open", page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const perPage = 10;
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Supplier account required" description="Only sellers and breaking yards can respond to parts requests." />;
  }
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  const myQuoteCondition = profileId ? { OR: [{ sellerId: profileId }, { yardId: profileId }] } : { id: "none" };

  const baseWhere = { status: "OPEN" as const };
  const tabWhere: Prisma.PartsRequestWhereInput =
    filter === "quoted" ? { ...baseWhere, quotations: { some: myQuoteCondition } }
    : filter === "closed" ? { status: { in: CLOSED_STATUSES } }
    : filter === "all" ? {}
    : baseWhere;

  const [requests, total, openCount, quotedCount, closedCount, allCount, balance, myQuotes, makes, models, categories] = await Promise.all([
    prisma.partsRequest.findMany({
      where: tabWhere,
      orderBy: [{ urgency: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage,
      include: {
        town: { select: { name: true } },
        quotations: { where: myQuoteCondition, select: { id: true } },
      },
    }),
    prisma.partsRequest.count({ where: tabWhere }),
    prisma.partsRequest.count({ where: baseWhere }),
    prisma.partsRequest.count({ where: { ...baseWhere, quotations: { some: myQuoteCondition } } }),
    prisma.partsRequest.count({ where: { status: { in: CLOSED_STATUSES } } }),
    prisma.partsRequest.count({}),
    leadBalance(user.id),
    prisma.quotation.count({ where: profileId ? { OR: [{ sellerId: profileId }, { yardId: profileId }] } : undefined }),
    prisma.vehicleMake.findMany({ select: { id: true, name: true } }),
    prisma.vehicleModel.findMany({ select: { id: true, name: true } }),
    prisma.category.findMany({ select: { id: true, name: true } }),
  ]);
  const makeName = new Map(makes.map((m) => [m.id, m.name]));
  const modelName = new Map(models.map((m) => [m.id, m.name]));
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  const tabs = [
    { key: "open", label: "Open", href: "/dashboard/requests?filter=open", count: openCount },
    { key: "quoted", label: "Quoted by me", href: "/dashboard/requests?filter=quoted", count: quotedCount },
    { key: "closed", label: "Closed", href: "/dashboard/requests?filter=closed", count: closedCount },
    { key: "all", label: "All", href: "/dashboard/requests?filter=all", count: allCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Parts requests</h1>
          <p className="text-sm text-ink-500">Live buyer requests waiting for quotations. Respond early - buyers compare quotes side by side.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="amber"><Coins size={12} className="inline" /> {balance} lead credits</Badge>
          <ButtonLink href="/dashboard/leads" size="sm" variant="outline">Buy credits</ButtonLink>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Open requests" value={openCount} icon={<Coins size={18} />} />
        <Stat label="Quotes submitted" value={myQuotes} tone="green" />
        <Stat label="Credits left" value={balance} tone="amber" />
      </div>

      <Tabs tabs={tabs} current={filter} />

      <div className="space-y-3">
        {requests.map((r) => {
          const quoted = r.quotations.length > 0;
          return (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink-900">{r.title}</h2>
                    {r.urgency === "URGENT" && <Badge tone="red">Urgent</Badge>}
                    {r.type === "FLEET" && <Badge tone="blue">Fleet</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    {r.ref} · {r.town?.name || "Zambia"} · {r.createdAt.toDateString()}
                    {r.makeId ? ` · ${makeName.get(r.makeId) || ""}${r.modelId ? ` ${modelName.get(r.modelId) || ""}` : ""}${r.year ? ` (${r.year})` : ""}` : ""}
                    {r.categoryId ? ` · ${categoryName.get(r.categoryId)}` : ""}
                    {r.budgetMax ? ` · budget up to ${formatKwacha(r.budgetMax)}` : ""}
                  </p>
                </div>
                <Badge tone={quoted ? "green" : "gray"}>{r.quotedCount} quotes</Badge>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-600">{r.description}</p>
              <div className="mt-3">
                {quoted ? (
                  <Badge tone="green">You have quoted this request</Badge>
                ) : (
                  <QuoteDialog requestId={r.id} refCode={r.ref} title={r.title} />
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {requests.length === 0 && (
        <EmptyState
          title={filter === "quoted" ? "No quoted requests in this view" : filter === "closed" ? "No closed requests yet" : "No open requests right now"}
          description={filter === "open" || filter === "all" ? "Requests appear here as buyers submit them across Zambia. Check back soon." : "Switch to the Open tab to see live requests you can quote on."}
        />
      )}

      {total > perPage && (
        <Pagination page={page} pages={Math.ceil(total / perPage)} basePath="/dashboard/requests" query={{ filter }} />
      )}
    </div>
  );
}
