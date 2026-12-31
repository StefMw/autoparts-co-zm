import { prisma } from "@/lib/db";
import { Badge, Card, Tabs, ButtonLink, Pagination } from "@/components/ui";
import { ResendButton } from "./resend-button";

export const metadata = { title: "Admin - Email logs" };

const STATUSES = ["", "QUEUED", "SENT", "FAILED", "DEAD", "SUPPRESSED", "MARKETING"];

export default async function EmailLogsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { status, page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const perPage = 40;
  const where = status ? { status } : {};

  const [total, messages] = await Promise.all([
    prisma.emailMessage.count({ where }),
    prisma.emailMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);
  const pages = Math.ceil(total / perPage);

  const tabs = STATUSES.map((s) => ({
    key: s,
    label: s || "All",
    href: s ? `/admin/emails/logs?status=${s}` : "/admin/emails/logs",
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Email logs</h1>
          <p className="text-sm text-ink-500">{total} messages - delivery status, bounces and failures with resend.</p>
        </div>
        <ButtonLink href="/admin/emails" variant="outline" size="sm">Email centre</ButtonLink>
      </div>

      <Tabs tabs={tabs} current={status || ""} />

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-ink-100 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-400">
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Template</th>
              <th className="px-4 py-2.5 font-semibold">Subject</th>
              <th className="px-4 py-2.5 font-semibold">Recipient</th>
              <th className="px-4 py-2.5 font-semibold">Attempts</th>
              <th className="px-4 py-2.5 font-semibold">Sent</th>
              <th className="px-4 py-2.5 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-50">
            {messages.map((m) => (
              <tr key={m.id} className="align-top hover:bg-ink-50/50">
                <td className="px-4 py-2.5">
                  <Badge tone={m.status === "SENT" ? "green" : m.status === "QUEUED" || m.status === "SENDING" ? "blue" : m.status === "SUPPRESSED" ? "gray" : "red"}>{m.status.toLowerCase()}</Badge>
                  {m.lastError && <p className="mt-1 max-w-[220px] truncate text-[11px] text-red-600" title={m.lastError}>{m.lastError}</p>}
                </td>
                <td className="px-4 py-2.5"><span className="font-mono text-xs text-ink-500">{m.templateKey}</span></td>
                <td className="max-w-[260px] px-4 py-2.5 text-ink-800"><span className="line-clamp-1">{m.subject}</span></td>
                <td className="px-4 py-2.5 text-xs text-ink-500">{m.toEmail}</td>
                <td className="px-4 py-2.5 text-xs text-ink-500">{m.attempts}/{m.maxAttempts}</td>
                <td className="px-4 py-2.5 text-xs text-ink-400">{m.sentAt ? m.sentAt.toLocaleString("en-ZM", { dateStyle: "short", timeStyle: "short" }) : m.createdAt.toLocaleString("en-ZM", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="px-4 py-2.5 text-right"><ResendButton id={m.id} status={m.status} /></td>
              </tr>
            ))}
            {messages.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-ink-400">No messages for this filter.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
      <Pagination page={page} pages={pages} basePath="/admin/emails/logs" query={{ status: status || undefined }} />
    </div>
  );
}
