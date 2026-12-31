import { prisma } from "@/lib/db";
import { Card, Badge, Pagination } from "@/components/ui";
import { PaymentsSubnav } from "../subnav";

export const metadata = { title: "Admin - Webhook logs" };

export default async function WebhooksPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const perPage = 30;
  const [total, logs] = await Promise.all([
    prisma.webhookLog.count(),
    prisma.webhookLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * perPage, take: perPage }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Webhook Logs</h1>
        <p className="text-sm text-ink-500">Every inbound provider webhook with signature validation result and processing status. Idempotent: duplicate events are recorded, not re-processed.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/webhooks" />

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-ink-100 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-400">
              <th className="px-4 py-2.5 font-semibold">Provider</th>
              <th className="px-4 py-2.5 font-semibold">Event</th>
              <th className="px-4 py-2.5 font-semibold">Signature</th>
              <th className="px-4 py-2.5 font-semibold">Processed</th>
              <th className="px-4 py-2.5 font-semibold">Payload (truncated)</th>
              <th className="px-4 py-2.5 font-semibold">Received</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-50">
            {logs.map((l) => (
              <tr key={l.id} className="align-top hover:bg-ink-50/50">
                <td className="px-4 py-2.5"><Badge tone="blue">{l.provider}</Badge></td>
                <td className="px-4 py-2.5 text-xs">{l.eventType || "-"}</td>
                <td className="px-4 py-2.5"><Badge tone={l.signatureValid ? "green" : "red"}>{l.signatureValid ? "valid" : "INVALID"}</Badge></td>
                <td className="px-4 py-2.5">
                  <Badge tone={l.processed ? (l.error ? "amber" : "green") : "red"}>{l.processed ? (l.error || "ok") : "pending"}</Badge>
                </td>
                <td className="max-w-[280px] px-4 py-2.5"><code className="line-clamp-2 text-[11px] text-ink-500">{l.payload.slice(0, 200)}</code></td>
                <td className="px-4 py-2.5 text-xs text-ink-400">{l.createdAt.toLocaleString("en-ZM")}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-400">No webhooks received yet.</td></tr>}
          </tbody>
        </table>
      </Card>
      <Pagination page={page} pages={Math.ceil(total / perPage)} basePath="/admin/payments/webhooks" />
    </div>
  );
}
