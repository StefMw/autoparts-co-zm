import { prisma } from "@/lib/db";
import { Card, Badge, StatusBadge, ButtonLink } from "@/components/ui";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { methodLabel } from "@/lib/payments";
import { PaymentsSubnav } from "../subnav";

export const metadata = { title: "Admin - Failed transactions" };

export default async function FailedPage() {
  const failed = await prisma.payment.findMany({
    where: { status: { in: ["FAILED", "EXPIRED", "CANCELLED", "RECONCILIATION_REQUIRED"] } },
    orderBy: { updatedAt: "desc" },
    take: 60,
    include: { user: { select: { name: true, email: true } } },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Failed Transactions</h1>
        <p className="text-sm text-ink-500">Failed, expired, cancelled and reconciliation-required payments. Customers can retry failed payments from their checkout link.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/failed" />

      <div className="space-y-3">
        {failed.map((p) => (
          <Card key={p.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <ButtonLink href={`/admin/payments/${p.id}`} variant="outline" size="sm"><span className="font-mono text-xs">{p.ref}</span></ButtonLink>
                <StatusBadge status={p.status} />
                <Badge tone="gray">{PURPOSE_LABELS[p.purpose] || p.purpose}</Badge>
                <Badge tone="gray">{methodLabel(p.method)}</Badge>
                <Badge tone="blue">{p.provider}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink-400">{p.user.name} · {p.updatedAt.toLocaleString("en-ZM")}{p.failureReason ? ` · ${p.failureReason}` : ""}</p>
            </div>
            <p className="text-sm font-bold text-ink-900">{formatKwacha(p.amount)}</p>
          </Card>
        ))}
        {failed.length === 0 && <Card className="p-8 text-center text-sm text-ink-400">No failed transactions.</Card>}
      </div>
    </div>
  );
}
