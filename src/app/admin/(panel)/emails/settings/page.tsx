import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";
import { emailAdminMeta } from "../actions";
import { loadStoredSmtpConfig, smtpPassword } from "@/lib/email/smtp";
import { EmailSettingsForm } from "./settings-form";
import { AlertToggle } from "./alert-toggle";

export const metadata = { title: "Admin - Email settings" };

const DNS_RECORDS = [
  { type: "SPF", host: "autoparts.co.zm", value: "v=spf1 include:_spf.resend.com ~all", note: "Authorises your email provider to send as autoparts.co.zm." },
  { type: "DKIM", host: "resend._domainkey.autoparts.co.zm", value: "(provided by Resend when the domain is verified)", note: "Cryptographically signs every email so inboxes trust it." },
  { type: "DMARC", host: "_dmarc.autoparts.co.zm", value: "v=DMARC1; p=quarantine; rua=mailto:security@autoparts.co.zm", note: "Tells receivers what to do with unauthenticated mail; reports go to security@." },
  { type: "Bounce", host: "-", value: "mx/send-route: bounce@autoparts.co.zm", note: "Hard bounces are recorded per message and suppress repeated sends." },
  { type: "Complaints", host: "-", value: "webhook: /api/webhooks/email (Resend event types)", note: "Spam complaints unsubscribe the recipient automatically." },
];

export default async function EmailSettingsPage() {
  const meta = await emailAdminMeta();
  const alerts = await prisma.adminAlertSetting.findMany();
  const alertMap = new Map(alerts.map((a) => [a.eventKey, a.enabled]));
  const smtpStored = await loadStoredSmtpConfig();
  const smtp = smtpStored
    ? {
        host: smtpStored.host,
        port: smtpStored.port,
        security: smtpStored.security,
        username: smtpStored.username,
        hasPassword: !!smtpPassword(smtpStored),
        fromName: smtpStored.fromName,
        fromEmail: smtpStored.fromEmail,
      }
    : null;

  const EVENTS: [string, string][] = [
    ["verification_application", "New business verification application"],
    ["suspicious_activity", "Suspicious activity detected"],
    ["fraud_report", "Fraud report submitted"],
    ["payment_webhook_failure", "Payment webhook failure"],
    ["repeated_payment_failures", "Repeated payment failures"],
    ["unusual_payment_activity", "Unusual payment activity"],
    ["new_advertiser", "New advertiser registration"],
    ["new_campaign", "New advertising campaign"],
    ["refund_request", "Refund request"],
    ["support_ticket", "New support ticket"],
    ["critical_error", "Critical application errors (recommended)"],
    ["reconciliation_mismatch", "Reconciliation mismatches"],
    ["provider_down", "Payment provider unavailable"],
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Email settings</h1>
        <p className="text-sm text-ink-500">Delivery provider (your own SMTP email server or Resend), administrator alert routing and deliverability records.</p>
      </div>

      <EmailSettingsForm
        provider={meta.providerSetting}
        recipients={meta.recipients.join(", ")}
        providerStatus={meta.status.detail}
        providerName={meta.provider.name}
        smtp={smtp}
      />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">Administrative alert events</h2>
        <p className="mb-3 mt-1 text-xs text-ink-500">Choose which events email the administrators. Security-critical payment alerts can be silenced temporarily during maintenance but are logged.</p>
        <div className="divide-y divide-ink-50">
          {EVENTS.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between py-2.5">
              <p className="text-sm text-ink-700">{label} <span className="font-mono text-[11px] text-ink-400">{key}</span></p>
              <AlertToggle eventKey={key} enabled={alertMap.get(key) ?? true} />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">Domain identity &amp; deliverability (autoparts.co.zm)</h2>
        <p className="mb-3 mt-1 text-xs text-ink-500">DNS records to publish with your DNS provider once a live provider is connected. With your own SMTP server the SPF record must instead authorise that server (e.g. <span className="font-mono">v=spf1 a mx ~all</span>); these are recommended values - copy the exact DKIM string from the provider dashboard.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-ink-100 text-left text-xs uppercase tracking-wide text-ink-400">
                <th className="py-2 pr-3 font-semibold">Record</th>
                <th className="py-2 pr-3 font-semibold">Host</th>
                <th className="py-2 pr-3 font-semibold">Value</th>
                <th className="py-2 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-50">
              {DNS_RECORDS.map((r) => (
                <tr key={r.type}>
                  <td className="py-2.5 pr-3"><Badge tone="blue">{r.type}</Badge></td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-ink-600">{r.host}</td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-ink-600">{r.value}</td>
                  <td className="py-2.5 text-xs text-ink-500">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink-400">Sender identities configured: noreply@ (transactional), support@ (help), info@, sales@, billing@ (receipts &amp; invoices), security@ (security alerts &amp; DMARC reports).</p>
      </Card>
    </div>
  );
}
