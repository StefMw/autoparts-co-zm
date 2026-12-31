import { prisma } from "@/lib/db";
import { Card, Badge, ButtonLink } from "@/components/ui";
import { formatKwacha } from "@/lib/money";
import { PaymentsSubnav } from "../subnav";
import { RunReconciliationButton, ResolveButtons } from "./reconciliation-controls";

export const metadata = { title: "Admin - Reconciliation" };

const TYPE_LABELS: Record<string, string> = {
  PROVIDER_SUCCESS_NOT_INTERNAL: "Provider success not marked internally",
  INTERNAL_SUCCESS_NOT_PROVIDER: "Internal success missing at provider",
  AMOUNT_MISMATCH: "Amount mismatch",
  DUPLICATE_REFERENCE: "Duplicate provider reference",
  UNMATCHED_REFUND: "Unmatched refund",
  DELAYED_SETTLEMENT: "Delayed settlement",
};

export default async function ReconciliationPage() {
  const issues = await prisma.reconciliationIssue.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 100 });
  const open = issues.filter((i) => i.status === "OPEN");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Reconciliation</h1>
          <p className="text-sm text-ink-500">Compares internal transactions against provider records and settlement reports. Runs automatically every 15 minutes.</p>
        </div>
        <RunReconciliationButton />
      </div>
      <PaymentsSubnav current="/admin/payments/reconciliation" />

      <Card className="p-0">
        <div className="border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-900">
          Issues <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">{open.length} open</span>
        </div>
        <div className="divide-y divide-ink-50">
          {issues.map((i) => (
            <div key={i.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={i.status === "OPEN" ? "red" : i.status === "RESOLVED" ? "green" : "gray"}>{i.status.toLowerCase()}</Badge>
                  <Badge tone="blue">{TYPE_LABELS[i.type] || i.type}</Badge>
                  <span className="text-xs text-ink-500">{i.provider}</span>
                  {i.paymentRef && <span className="font-mono text-xs text-ink-500">{i.paymentRef}</span>}
                </div>
                <p className="mt-1 text-xs text-ink-600">{i.detail}</p>
                {i.resolutionNote && <p className="text-xs text-green-700">Resolution: {i.resolutionNote}</p>}
              </div>
              {i.status === "OPEN" && <ResolveButtons id={i.id} />}
              <span className="text-xs text-ink-300">{i.createdAt.toLocaleString("en-ZM")}</span>
            </div>
          ))}
          {issues.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-ink-400">
              No reconciliation issues - internal records and provider ledgers agree.
            </div>
          )}
        </div>
      </Card>

      <ButtonLink href="/admin/payments/failed" variant="outline" size="sm">Related: failed transactions</ButtonLink>
    </div>
  );
}
