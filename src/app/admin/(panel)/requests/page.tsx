import { prisma } from "@/lib/db";
import { Card, Badge, StatusBadge } from "@/components/ui";
import { AdminActionButtons } from "../admin-ui";

export const metadata = { title: "Admin - Requests" };

export default async function AdminRequestsPage() {
  const [requests, quotations] = await Promise.all([
    prisma.partsRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { buyer: { select: { name: true, email: true } }, town: { select: { name: true } }, quotations: { select: { id: true } } },
    }),
    prisma.quotation.count(),
  ]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Parts &amp; fleet requests</h1>
      <p className="text-sm text-ink-500">{requests.length} recent requests · {quotations} quotations submitted through the lead network.</p>

      <div className="space-y-3">
        {requests.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink-900">{r.title}</p>
                  {r.type === "FLEET" && <Badge tone="blue">Fleet</Badge>}
                  {r.urgency === "URGENT" && <Badge tone="red">Urgent</Badge>}
                  <StatusBadge status={r.status} />
                </div>
                <p className="mt-1 text-xs text-ink-400">
                  {r.ref} · buyer {r.buyer.name} ({r.buyer.email}) · {r.town?.name || "Zambia"} · {r.createdAt.toDateString()} · {r.quotations.length} quotes
                </p>
              </div>
              <AdminActionButtons
                actions={[
                  ...(r.status === "OPEN" ? [{ label: "Close", kind: "moderateRequest" as const, args: [r.id, "CLOSE"] }] : []),
                  { label: "Delete", kind: "moderateRequest", args: [r.id, "DELETE"], tone: "danger", confirmText: "Delete this request permanently?" },
                ]}
              />
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-ink-600">{r.description}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
