import { prisma } from "@/lib/db";
import { Card, Badge, ButtonLink } from "@/components/ui";
import { formatKwacha } from "@/lib/money";
import { methodLabel } from "@/lib/payments";
import { PaymentsSubnav } from "../subnav";
import { RefundForm } from "./refund-form";

export const metadata = { title: "Admin - Refunds" };

export default async function RefundsPage() {
  const [refundable, refunds] = await Promise.all([
    prisma.payment.findMany({
      where: { status: { in: ["SUCCESSFUL", "COMPLETED"] } },
      orderBy: { verifiedAt: "desc" },
      take: 20,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.refund.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { payment: { include: { user: { select: { name: true } } } } } }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Refunds</h1>
        <p className="text-sm text-ink-500">Full or partial refunds through the original provider. Customers receive refund emails.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/refunds" />

      <Card className="p-0">
        <div className="border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-900">Successful payments available for refund</div>
        <div className="divide-y divide-ink-50">
          {refundable.map((p) => {
            const remaining = p.amount - p.refundAmount;
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-ink-500">{p.ref} · {p.user.name}</p>
                  <p className="text-xs text-ink-400">{methodLabel(p.method)} · paid {p.verifiedAt?.toLocaleDateString("en-ZM") || "-"}</p>
                </div>
                <span className="text-sm font-semibold text-ink-900">{formatKwacha(remaining)}</span>
                <Badge tone="gray">refundable</Badge>
                <RefundForm paymentId={p.id} max={remaining} />
              </div>
            );
          })}
          {refundable.length === 0 && <p className="px-4 py-6 text-sm text-ink-400">No successful payments yet.</p>}
        </div>
      </Card>

      <Card className="p-0">
        <div className="border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-900">Refund history</div>
        <div className="divide-y divide-ink-50">
          {refunds.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
              <Badge tone={r.status === "COMPLETED" ? "green" : r.status === "REJECTED" ? "red" : "amber"}>{r.status.toLowerCase()}</Badge>
              <span className="font-mono text-xs text-ink-500">{r.payment.ref}</span>
              <span className="text-ink-700">{formatKwacha(r.amount)}</span>
              <span className="text-xs text-ink-400">{r.reason || "-"}</span>
              <span className="ml-auto text-xs text-ink-300">{r.createdAt.toLocaleString("en-ZM")}</span>
            </div>
          ))}
          {refunds.length === 0 && <p className="px-4 py-6 text-sm text-ink-400">No refunds processed yet.</p>}
        </div>
      </Card>
    </div>
  );
}
