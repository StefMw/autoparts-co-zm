import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";

export const metadata = { title: "Admin - Audit log" };

export default async function AdminAuditPage() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Audit log</h1>
        <p className="text-sm text-ink-500">Immutable trail of every important administrative action - moderation, verification, payments, pricing changes and account actions.</p>
      </div>

      <div className="overflow-x-auto card p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-400">
              <th className="p-3 font-medium">When</th>
              <th className="p-3 font-medium">Actor</th>
              <th className="p-3 font-medium">Action</th>
              <th className="p-3 font-medium">Entity</th>
              <th className="p-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b border-ink-100 last:border-0">
                <td className="p-3 whitespace-nowrap text-ink-500">{l.createdAt.toLocaleString("en-ZM")}</td>
                <td className="p-3 font-mono text-xs text-ink-500">{l.actorId?.slice(0, 10) || "system"}</td>
                <td className="p-3"><Badge tone="gray">{l.action}</Badge></td>
                <td className="p-3 text-ink-600">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(0, 10)}…` : ""}</td>
                <td className="p-3 max-w-xs truncate text-xs text-ink-400">{l.meta}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={5} className="p-3 text-ink-400">No audit entries yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
