import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card, Badge, StatusBadge, ButtonLink } from "@/components/ui";
import { formatKwacha, PURPOSE_LABELS } from "@/lib/money";
import { methodLabel } from "@/lib/payments";
import { PaymentsSubnav } from "../subnav";
import { VerifyButton } from "./detail-controls";

export const metadata = { title: "Admin - Transaction detail" };

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: { user: { select: { name: true, email: true } }, events: { orderBy: { createdAt: "asc" }, take: 100 }, refunds: true },
  });
  if (!payment) notFound();

  const meta = (() => {
    try { return JSON.parse(payment.meta || "{}") as Record<string, unknown>; } catch { return {}; }
  })();

  return (
    <div className="space-y-5">
      <PaymentsSubnav current="/admin/payments" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-xl font-bold text-ink-900">{payment.ref}</h1>
          <p className="text-sm text-ink-500">{payment.customerName || payment.user.name} · {payment.customerEmail || payment.user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={payment.status} />
          <VerifyButton id={payment.id} provider={payment.provider} status={payment.status} />
          <ButtonLink href={`/receipt/${payment.receiptNumber || payment.ref}`} variant="outline" size="sm" target="_blank">Receipt</ButtonLink>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-ink-900">Transaction record (immutable ledger)</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {([
              ["Amount", `${formatKwacha(payment.amount)} ${payment.currency}`],
              ["Purpose", PURPOSE_LABELS[payment.purpose] || payment.purpose],
              ["Customer-selected method", methodLabel(payment.method)],
              ["Actual provider (internal)", payment.provider],
              ["Provider transaction reference", payment.providerRef || "-"],
              ["Provider response reference", payment.providerResponseRef || "-"],
              ["Attempts", String(payment.attemptCount)],
              ["Failover note", payment.failoverNote || "-"],
              ["Provider fee", payment.providerFee != null ? formatKwacha(payment.providerFee) : "-"],
              ["Receipt number", payment.receiptNumber || "-"],
              ["Refunded amount", formatKwacha(payment.refundAmount)],
              ["Failure reason", payment.failureReason || "-"],
              ["Initiated", payment.createdAt.toLocaleString("en-ZM")],
              ["Completed", payment.verifiedAt ? payment.verifiedAt.toLocaleString("en-ZM") : "-"],
              ["Idempotency key", payment.idempotencyKey || "-"],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-ink-50 pb-1.5">
                <dt className="text-xs text-ink-400">{k}</dt>
                <dd className="text-right font-medium text-ink-800">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-900">Order metadata</h2>
            <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-ink-50 p-3 text-xs text-ink-700">{JSON.stringify(meta, null, 1)}</pre>
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-900">Refunds</h2>
            {payment.refunds.length === 0 && <p className="mt-1 text-xs text-ink-400">No refunds on this transaction.</p>}
            {payment.refunds.map((r) => (
              <div key={r.id} className="mt-2 flex items-center justify-between text-sm">
                <span>{formatKwacha(r.amount)} · {r.status.toLowerCase()}</span>
                <span className="text-xs text-ink-400">{r.createdAt.toLocaleDateString("en-ZM")}</span>
              </div>
            ))}
            <ButtonLink href="/admin/payments/refunds" variant="outline" size="sm" className="mt-3">Open refunds console</ButtonLink>
          </Card>
        </div>
      </div>

      <Card className="p-0">
        <div className="border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-900">Event timeline</div>
        <div className="divide-y divide-ink-50">
          {payment.events.map((e) => (
            <div key={e.id} className="flex flex-wrap items-baseline gap-2 px-4 py-2 text-sm">
              <Badge tone={e.type.includes("ERROR") ? "red" : e.type === "STATE_CHANGED" ? "blue" : e.type === "WEBHOOK_DUPLICATE" ? "amber" : "gray"}>{e.type}</Badge>
              <span className="text-ink-700">{e.message}</span>
              <span className="ml-auto text-xs text-ink-300">{e.createdAt.toLocaleString("en-ZM")}</span>
            </div>
          ))}
          {payment.events.length === 0 && <p className="px-4 py-6 text-sm text-ink-400">No events recorded.</p>}
        </div>
      </Card>
    </div>
  );
}
