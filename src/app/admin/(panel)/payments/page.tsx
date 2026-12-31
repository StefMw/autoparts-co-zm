import { prisma } from "@/lib/db";
import { Card, StatusBadge, Badge, Stat, ButtonLink } from "@/components/ui";
import { formatKwacha, PAYMENT_LABELS, PURPOSE_LABELS } from "@/lib/money";
import { methodLabel } from "@/lib/payments";
import { PaymentsSubnav } from "./subnav";

export const metadata = { title: "Admin - Payment Management" };

const STATUS_TABS = ["", "AWAITING_VERIFICATION", "AWAITING_CUSTOMER_ACTION", "PENDING", "PROCESSING", "SUCCESSFUL", "COMPLETED", "FAILED", "RECONCILIATION_REQUIRED", "REFUNDED", "EXPIRED"];

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const where = status ? { status: status as never } : {};

  const [payments, totals, health] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.payment.groupBy({ by: ["status"], _count: { id: true }, _sum: { amount: true } }),
    prisma.paymentProviderConfig.findMany(),
  ]);

  const sumFor = (statuses: string[]) =>
    totals.filter((t) => statuses.includes(t.status)).reduce((n, t) => n + (t._sum.amount || 0), 0);
  const countFor = (statuses: string[]) =>
    totals.filter((t) => statuses.includes(t.status)).reduce((n, t) => n + (typeof t._count === "number" ? t._count : t._count.id || 0), 0);
  const count = (s: string) => {
    const t = totals.find((x) => x.status === s);
    return typeof t?._count === "number" ? t._count : (t?._count as { id?: number })?.id || 0;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Payment Management</h1>
        <p className="text-sm text-ink-500">Dual-gateway payment platform - Flutterwave and ZynlePay behind customer-facing methods (Airtel Money, MTN MoMo, Zamtel Kwacha, Visa/Mastercard).</p>
      </div>

      <PaymentsSubnav current="/admin/payments" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Successful volume" value={formatKwacha(sumFor(["SUCCESSFUL", "COMPLETED"]))} sub={`${countFor(["SUCCESSFUL", "COMPLETED"])} payments`} tone="green" />
        <Stat label="Awaiting verification" value={formatKwacha(sumFor(["AWAITING_VERIFICATION"]))} sub={`${count("AWAITING_VERIFICATION")} manual payments`} tone="amber" />
        <Stat label="In flight" value={String(countFor(["CREATED", "INITIATED", "PENDING", "AWAITING_CUSTOMER_ACTION", "PROCESSING"]))} sub="awaiting customer/provider" tone="blue" />
        <Stat label="Failed" value={String(countFor(["FAILED"]))} sub="see Failed Transactions" tone="red" />
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-sm font-semibold text-ink-900">Provider health</p>
          {health.map((h) => (
            <div key={h.code} className="flex items-center gap-2 rounded-lg border border-ink-100 px-3 py-1.5">
              <span className="text-sm font-medium text-ink-800">{h.code}</span>
              <Badge tone={h.connectionStatus === "CONNECTED" ? "green" : h.connectionStatus === "TEST_MODE" ? "blue" : h.connectionStatus === "DISABLED" ? "gray" : "red"}>{h.connectionStatus === "TEST_MODE" ? "test mode" : h.connectionStatus.toLowerCase()}</Badge>
              <Badge tone={h.enabled ? "green" : "red"}>{h.enabled ? "enabled" : "disabled"}</Badge>
              <span className="text-xs text-ink-400">{h.mode} · last webhook {h.lastWebhookAt ? h.lastWebhookAt.toLocaleString("en-ZM", { dateStyle: "short", timeStyle: "short" }) : "never"}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((s) => (
          <a key={s || "all"} href={s ? `/admin/payments?status=${s}` : "/admin/payments"} className={`rounded-full px-3 py-1.5 text-xs font-medium ${(!status && !s) || status === s ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}>
            {s ? s.replaceAll("_", " ").toLowerCase() : "all"}
          </a>
        ))}
      </div>

      <div className="space-y-3">
        {payments.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <ButtonLink href={`/admin/payments/${p.id}`} variant="outline" size="sm">
                    <span className="font-mono text-xs">{p.ref}</span>
                  </ButtonLink>
                  <StatusBadge status={p.status} />
                  <Badge tone="gray">{PURPOSE_LABELS[p.purpose] || p.purpose}</Badge>
                  <Badge tone="gray">{methodLabel(p.method)}</Badge>
                  <Badge tone="blue">{p.provider}</Badge>
                  {p.attemptCount > 1 && <Badge tone="amber">attempt #{p.attemptCount}</Badge>}
                  {p.failoverNote && <Badge tone="amber">failover</Badge>}
                </div>
                <p className="mt-1 text-xs text-ink-400">
                  {p.user.name} ({p.user.email}) · created {p.createdAt.toLocaleString("en-ZM")}
                  {p.providerRef ? ` · provider ref ${p.providerRef}` : ""}
                  {p.receiptNumber ? ` · receipt ${p.receiptNumber}` : ""}
                </p>
                {p.failureReason && <p className="mt-1 text-xs text-red-600">{p.failureReason}</p>}
              </div>
              <div className="flex flex-col items-end gap-2">
                <p className="text-lg font-bold text-ink-900">{formatKwacha(p.amount)}</p>
              </div>
            </div>
          </Card>
        ))}
        {payments.length === 0 && (
          <Card className="p-8 text-center text-sm text-ink-400">No payments for this filter.</Card>
        )}
      </div>
    </div>
  );
}
