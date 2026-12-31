import { prisma } from "@/lib/db";
import { Card, Stat, Badge, ButtonLink } from "@/components/ui";
import { emailAdminMeta } from "./actions";
import { Mail, Send, AlertTriangle, CheckCircle2, FileText, Settings2 } from "lucide-react";

export const metadata = { title: "Admin - Emails" };

export default async function AdminEmailsPage() {
  const [counts, recent, meta, providerConfig] = await Promise.all([
    prisma.emailMessage.groupBy({ by: ["status"], _count: true }),
    prisma.emailMessage.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
    emailAdminMeta(),
    prisma.paymentProviderConfig.count().catch(() => 0),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const totalSent = count("SENT");
  const failed = count("FAILED") + count("DEAD");
  const successRate = totalSent + failed > 0 ? Math.round((totalSent / (totalSent + failed)) * 100) : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Email centre</h1>
          <p className="text-sm text-ink-500">Branded transactional email delivery, templates, logs and alert configuration.</p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/admin/emails/templates" variant="outline" size="sm"><FileText size={14} /> Templates</ButtonLink>
          <ButtonLink href="/admin/emails/logs" variant="outline" size="sm">Logs</ButtonLink>
          <ButtonLink href="/admin/emails/settings" variant="outline" size="sm"><Settings2 size={14} /> Settings</ButtonLink>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Queued" value={count("QUEUED")} sub="waiting to send" icon={<Mail size={16} />} />
        <Stat label="Sent" value={totalSent} sub={`${successRate}% success rate${meta.provider.name === "sandbox" ? " (simulated)" : ""}`} tone="green" icon={<Send size={16} />} />
        <Stat label="Failed / dead" value={failed} sub="retrying or dead-lettered" tone="red" icon={<AlertTriangle size={16} />} />
        <Stat label="Suppressed" value={count("SUPPRESSED")} sub="blocked by user preferences" tone="dark" icon={<CheckCircle2 size={16} />} />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-900">Delivery provider</h2>
            <p className="mt-1 max-w-2xl text-xs text-ink-500">{meta.status.detail}</p>
          </div>
          <Badge tone={meta.provider.name === "sandbox" ? "red" : meta.status.ok ? "green" : "amber"}>
            {meta.provider.name === "sandbox" ? "Sandbox - NOT delivering" : meta.provider.name === "resend" ? "Resend (live)" : meta.status.ok ? "SMTP (live)" : "SMTP (connection problem)"}
          </Badge>
        </div>
        {meta.provider.name === "sandbox" && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">Emails are not being delivered to users.</p>
            <p className="mt-1 text-xs leading-relaxed">
              The sandbox simulator renders and records every email (so it appears &quot;sent&quot; here) but never connects to a real mail server.
              To start real delivery: go to <b>Email settings</b> and save your mail server (Imbra email hosting: host <b>imbra.email</b>, port <b>465</b>,
              SSL/TLS, username = the full mailbox address e.g. no-reply@autoparts.co.zm, password = the mailbox password) - or set
              SMTP_HOST / SMTP_PORT / SMTP_SECURITY / SMTP_USER / SMTP_PASS in .env and restart the app.
            </p>
            <div className="mt-2">
              <ButtonLink href="/admin/emails/settings" variant="primary" size="sm"><Settings2 size={14} /> Configure email delivery now</ButtonLink>
            </div>
          </div>
        )}
        {meta.provider.name !== "sandbox" && !meta.status.ok && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Delivery is failing - the mail server rejected the last connection attempt.</p>
            <p className="mt-1 text-xs">Queued emails retry automatically with backoff. Check the settings and the error detail above, then use &quot;Send test email&quot; on the settings page to confirm.</p>
            <div className="mt-2">
              <ButtonLink href="/admin/emails/settings" variant="outline" size="sm"><Settings2 size={14} /> Open email settings</ButtonLink>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-0">
        <div className="border-b border-ink-100 px-4 py-3 text-sm font-semibold text-ink-900">Recent emails</div>
        <div className="divide-y divide-ink-50">
          {recent.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
              <Badge tone={m.status === "SENT" ? "green" : m.status === "QUEUED" || m.status === "SENDING" ? "blue" : m.status === "SUPPRESSED" ? "gray" : "red"}>{m.status.toLowerCase()}</Badge>
              <span className="font-mono text-xs text-ink-400">{m.templateKey}</span>
              <span className="min-w-0 flex-1 truncate text-ink-700">{m.subject}</span>
              <span className="text-xs text-ink-400">{m.toEmail}</span>
              <span className="text-xs text-ink-300">{m.createdAt.toLocaleString("en-ZM", { dateStyle: "short", timeStyle: "short" })}</span>
            </div>
          ))}
          {recent.length === 0 && <p className="px-4 py-6 text-center text-sm text-ink-400">No emails yet - they appear here the moment any platform event fires.</p>}
        </div>
      </Card>
    </div>
  );
}
