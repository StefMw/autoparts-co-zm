import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";

export const metadata = { title: "Admin - Message log" };

export default async function AdminMessagesPage() {
  const logs = await prisma.messageLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Message log</h1>
        <p className="text-sm text-ink-500">
          Every email and SMS the platform generated. Messages stay QUEUED until a provider (SMTP / SMS gateway) is
          configured - nothing is ever marked sent without a real provider, so nothing silently disappears.
        </p>
      </div>

      <div className="overflow-x-auto card p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
              <th className="p-3 font-medium">When</th>
              <th className="p-3 font-medium">Channel</th>
              <th className="p-3 font-medium">To</th>
              <th className="p-3 font-medium">Subject</th>
              <th className="p-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-ink-100 last:border-0">
                <td className="p-3 whitespace-nowrap text-ink-500">{l.createdAt.toLocaleString("en-ZM")}</td>
                <td className="p-3"><Badge tone="gray">{l.channel}</Badge></td>
                <td className="p-3 text-ink-600">{l.to}</td>
                <td className="p-3 max-w-xs truncate text-ink-600">{l.subject || l.body?.slice(0, 60)}</td>
                <td className="p-3">
                  <Badge tone={l.status === "SENT" ? "green" : l.status === "FAILED" ? "red" : "amber"}>{l.status.toLowerCase()}</Badge>
                  {l.error && <p className="text-xs text-red-500">{l.error}</p>}
                </td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={5} className="p-3 text-ink-400">No messages generated yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
