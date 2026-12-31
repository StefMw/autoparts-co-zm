import { prisma } from "@/lib/db";
import { Card, Badge, Stat } from "@/components/ui";
import { formatKwacha } from "@/lib/money";
import { methodLabel } from "@/lib/payments";
import { PaymentsSubnav } from "../subnav";

export const metadata = { title: "Admin - Settlement reports" };

export default async function SettlementsPage() {
  const payments = await prisma.payment.findMany({
    where: { status: { in: ["SUCCESSFUL", "COMPLETED", "REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED"] }, provider: { not: "MANUAL" }, verifiedAt: { not: null } },
    orderBy: { verifiedAt: "desc" },
    take: 500,
  });

  const byProvider = new Map<string, { count: number; gross: number; fees: number; refunds: number; byMethod: Map<string, { count: number; amount: number }> }>();
  for (const p of payments) {
    const bucket = byProvider.get(p.provider) || { count: 0, gross: 0, fees: 0, refunds: 0, byMethod: new Map() };
    bucket.count += 1;
    bucket.gross += p.amount;
    bucket.fees += p.providerFee || Math.round(p.amount * 0.029 * 100) / 100;
    bucket.refunds += p.refundAmount;
    const m = bucket.byMethod.get(p.method) || { count: 0, amount: 0 };
    m.count += 1;
    m.amount += p.amount;
    bucket.byMethod.set(p.method, m);
    byProvider.set(p.provider, bucket);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Settlement Reports</h1>
        <p className="text-sm text-ink-500">Gross volume, estimated provider fees and net settlement per gateway (internal accounting view - gateway brands are internal only).</p>
      </div>
      <PaymentsSubnav current="/admin/payments/settlements" />

      {[...byProvider.entries()].map(([provider, b]) => (
        <Card key={provider} className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-sm font-bold text-ink-900">{provider}</h2>
            <Badge tone="gray">{b.count} transactions</Badge>
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-4">
            <Stat label="Gross" value={formatKwacha(b.gross)} tone="green" />
            <Stat label="Provider fees (est.)" value={formatKwacha(b.fees)} tone="amber" />
            <Stat label="Refunds" value={formatKwacha(b.refunds)} tone="red" />
            <Stat label="Net settlement" value={formatKwacha(b.gross - b.fees - b.refunds)} tone="blue" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[...b.byMethod.entries()].map(([m, v]) => (
              <span key={m} className="rounded-full bg-ink-100 px-3 py-1 text-xs text-ink-600">
                {methodLabel(m)}: {v.count} × {formatKwacha(v.amount)}
              </span>
            ))}
          </div>
        </Card>
      ))}
      {byProvider.size === 0 && <Card className="p-8 text-center text-sm text-ink-400">No settled payments yet.</Card>}
    </div>
  );
}
