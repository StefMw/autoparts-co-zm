"use client";

import { useTransition, useState } from "react";
import { Button, Card, Alert, Field, Input, Badge } from "@/components/ui";
import { adminSaveEmailSettingsAction, adminTestEmailServerAction } from "../actions";

export interface SmtpFormConfig {
  host: string;
  port: number;
  security: "none" | "starttls" | "ssl";
  username: string;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
}

export function EmailSettingsForm({
  provider,
  recipients,
  providerStatus,
  providerName,
  smtp,
}: {
  provider: string;
  recipients: string;
  providerStatus: string;
  providerName: string;
  smtp: SmtpFormConfig | null;
}) {
  const [pending, start] = useTransition();
  const [testing, startTest] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [testMsg, setTestMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [providerChoice, setProviderChoice] = useState(provider);
  const [to, setTo] = useState(recipients);
  const [testTo, setTestTo] = useState(recipients.split(",")[0]?.trim() || "");

  const badge = providerName === "smtp" ? { tone: "green" as const, label: "Your SMTP server (live)" }
    : providerName === "resend" ? { tone: "green" as const, label: "Resend (live)" }
    : { tone: "amber" as const, label: "Sandbox simulator" };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-ink-900">Delivery provider</h2>
        <Badge tone={badge.tone}>{badge.label}</Badge>
        <p className="text-xs text-ink-400">{providerStatus}</p>
      </div>
      {msg && <div className="mb-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <form
        action={(fd: FormData) =>
          start(async () => {
            const res = await adminSaveEmailSettingsAction({
              provider: String(fd.get("provider") || "auto"),
              adminRecipients: String(fd.get("recipients") || ""),
              smtp: {
                host: String(fd.get("smtp_host") || ""),
                port: String(fd.get("smtp_port") || ""),
                security: String(fd.get("smtp_security") || "starttls"),
                username: String(fd.get("smtp_username") || ""),
                password: String(fd.get("smtp_password") || ""),
                fromName: String(fd.get("smtp_from_name") || ""),
                fromEmail: String(fd.get("smtp_from_email") || ""),
              },
            });
            setMsg(res.ok ? { tone: "success", text: "Email settings saved. Use the test button below to confirm delivery." } : { tone: "error", text: res.error || "Save failed" });
          })
        }
        className="space-y-4"
      >
        <Field label="Active provider" hint="“Your own SMTP server” sends every platform email (receipts, notifications, admin alerts) through the mail server you configure below - e.g. your cPanel/Plesk mailbox or Gmail workspace.">
          <select name="provider" value={providerChoice} onChange={(e) => setProviderChoice(e.target.value)} className="input w-auto">
            <option value="auto">Auto-detect</option>
            <option value="smtp">Your own SMTP server / email server</option>
            <option value="resend">Resend (requires RESEND_API_KEY)</option>
            <option value="sandbox">Sandbox simulator (no real email)</option>
          </select>
        </Field>

        {(providerChoice === "smtp" || providerChoice === "auto") && (
          <div className="rounded-lg border border-ink-100 bg-ink-50/60 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              {providerChoice === "auto" ? "Your email server (SMTP) details - auto-detected when filled" : "Your email server (SMTP) details"}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mail server host" hint="The “Outgoing server (SMTP) hostname” from your hosting provider - for Imbra email hosting it is imbra.email.">
                <Input name="smtp_host" defaultValue={smtp?.host || ""} placeholder="imbra.email" className="w-full" />
              </Field>
              <Field label="Port" hint="The SMTP port from your provider's connection settings - Imbra uses 465. (587 with STARTTLS is the common alternative.)">
                <Input name="smtp_port" type="number" min={1} max={65535} defaultValue={smtp?.port || 465} className="w-full" />
              </Field>
              <Field label="Encryption" hint="Must match the SSL/TLS column in your provider's settings.">
                <select name="smtp_security" defaultValue={smtp?.security || "ssl"} className="input w-auto">
                  <option value="ssl">SSL/TLS (port 465 - Imbra default)</option>
                  <option value="starttls">STARTTLS (port 587)</option>
                  <option value="none">None (unencrypted - local networks only)</option>
                </select>
              </Field>
              <Field label="Username" hint="The full mailbox address created in your hosting panel, e.g. noreply@autoparts.co.zm. Leave empty only if the server needs no login.">
                <Input name="smtp_username" defaultValue={smtp?.username || ""} placeholder="noreply@autoparts.co.zm" className="w-full" autoComplete="off" />
              </Field>
              <Field label="Password" hint={smtp?.hasPassword ? "A password is saved. Leave blank to keep it; type a new one to replace it." : "That mailbox's password (never shown again, stored encrypted)."}>
                <Input name="smtp_password" type="password" placeholder={smtp?.hasPassword ? "•••••••• (saved - leave blank to keep)" : ""} className="w-full" autoComplete="new-password" />
              </Field>
              <Field label="From name" hint="Shown in the inbox, e.g. “Autoparts.co.zm”.">
                <Input name="smtp_from_name" defaultValue={smtp?.fromName || "Autoparts.co.zm"} className="w-full" />
              </Field>
              <Field label="From email" hint="Must be a real mailbox on the mail server, or replies/bounces will fail.">
                <Input name="smtp_from_email" defaultValue={smtp?.fromEmail || "noreply@autoparts.co.zm"} className="w-full" />
              </Field>
            </div>
            <p className="text-xs text-ink-400">Imbra email hosting: imbra.email · port 465 · SSL/TLS · username = the full mailbox address. Only the “Outgoing server (SMTP)” row matters here - IMAP/POP are for mail apps that receive mail. Gmail workspace alternative: smtp.gmail.com port 587 STARTTLS with an app password.</p>
          </div>
        )}

        <Field label="Administrator alert recipients" hint="Comma-separated. Security and payment alerts go to these inboxes.">
          <Input name="recipients" value={to} onChange={(e) => setTo(e.target.value)} className="w-full" />
        </Field>
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save email settings"}</Button>
      </form>

      <div className="mt-5 border-t border-ink-100 pt-4">
        <h3 className="text-sm font-semibold text-ink-900">Send a test email</h3>
        <p className="mb-2 mt-0.5 text-xs text-ink-500">Sends immediately with the settings above and reports your mail server&apos;s exact response if something is wrong.</p>
        {testMsg && <div className="mb-3"><Alert tone={testMsg.tone}>{testMsg.text}</Alert></div>}
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-64">
            <Field label="Test recipient">
              <Input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@yourdomain.com" className="w-full" />
            </Field>
          </div>
          <Button
            variant="outline"
            disabled={testing || !testTo}
            onClick={() =>
              startTest(async () => {
                setTestMsg(null);
                const res = await adminTestEmailServerAction(testTo);
                setTestMsg(res.ok ? { tone: "success", text: res.detail || "Test email sent." } : { tone: "error", text: res.error || "Test failed" });
              })
            }
          >
            {testing ? "Sending..." : "Send test email"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
