// Pluggable email delivery providers.
// - Resend: production transactional email (HTTPS API, works with
//   domain-verified sending from autoparts.co.zm).
// - SMTP: the administrator's own email server (cPanel/Plesk mailbox,
//   Gmail workspace, Zoho, VPS MTA...) configured from
//   Admin > Email centre > Settings - host, port, encryption,
//   username, password. Delivered with nodemailer.
// - Sandbox: built-in delivery simulator used when no provider is
//   configured. Messages are fully rendered and recorded (SENT +
//   DELIVERED events) so the whole platform flow works end-to-end
//   locally, and so acceptance tests can be demonstrated without
//   live credentials. Clearly reported as "sandbox" everywhere.
// The provider is chosen in Admin > Email centre > Settings; that
// choice takes priority over the EMAIL_PROVIDER env var, which remains
// the fallback for deployments that never touch the admin panel.
// Add SES/Postmark/etc. by implementing EmailProvider and registering
// it in activeProvider() - nothing else in the app changes.
import "server-only";
import { getSetting } from "@/lib/settings";
import { loadStoredSmtpConfig, smtpConfigured, smtpUsable, smtpConfigSource, smtpFromHeader, buildSmtpTransport } from "./smtp";
import type { EmailProvider, OutgoingEmail, SendResult } from "./types";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const SENDER_ADDRESSES = {
  noreply: "noreply@autoparts.co.zm",
  support: "support@autoparts.co.zm",
  info: "info@autoparts.co.zm",
  sales: "sales@autoparts.co.zm",
  billing: "billing@autoparts.co.zm",
  security: "security@autoparts.co.zm",
} as const;

export function fromHeader(kind: keyof typeof SENDER_ADDRESSES = "noreply"): string {
  return `Autoparts.co.zm <${SENDER_ADDRESSES[kind]}>`;
}

/** Resend transactional email provider (https://resend.com). */
class ResendProvider implements EmailProvider {
  readonly name = "resend";
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async send(msg: OutgoingEmail): Promise<SendResult> {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromHeader(),
          to: [msg.to],
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          headers: msg.headers,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok) {
        return { accepted: false, provider: this.name, error: data.message || `HTTP ${res.status}` };
      }
      return { accepted: true, id: data.id, provider: this.name };
    } catch (e) {
      return { accepted: false, provider: this.name, error: String(e) };
    }
  }

  async status() {
    try {
      const res = await fetch("https://api.resend.com/domains", {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      if (!res.ok) return { ok: false, detail: `API responded ${res.status}` };
      const data = (await res.json()) as { data?: { name: string; status: string }[] };
      const domain = data.data?.find((d) => d.name?.includes("autoparts.co.zm"));
      return {
        ok: true,
        detail: domain
          ? `Domain ${domain.name} status: ${domain.status}`
          : "API connected. autoparts.co.zm not yet added as a sending domain.",
      };
    } catch (e) {
      return { ok: false, detail: String(e) };
    }
  }
}

/**
 * Sandbox delivery simulator. Renders and stores the message exactly
 * like a real provider would accept it, then simulates the delivery
 * lifecycle. Used when RESEND_API_KEY is absent - the UI and admin
 * dashboards always label this mode clearly.
 */
class SandboxProvider implements EmailProvider {
  readonly name = "sandbox";

  async send(msg: OutgoingEmail): Promise<SendResult> {
    const id = `sandbox-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    // Deliverability simulation: the special address bounces, like a
    // real provider would report. Everything else is delivered.
    if (/^(bounce|bounce@)/i.test(msg.to)) {
      return { accepted: false, id, provider: this.name, error: "Simulated hard bounce (sandbox address)" };
    }
    if (process.env.NODE_ENV !== "production") {
      console.log(`[email:sandbox] -> ${msg.to} :: ${msg.subject}`);
    }
    return { accepted: true, id, provider: this.name };
  }

  async status() {
    return {
      ok: true,
      detail: "Sandbox simulator active - emails are rendered, queued and tracked but not sent over SMTP. Configure RESEND_API_KEY (or another provider adapter) for live delivery.",
    };
  }
}

/**
 * SMTP delivery through the administrator's own email server.
 * Configuration lives in the encrypted "email.smtp" platform setting,
 * edited from Admin > Email centre > Settings. Connection/auth errors
 * are surfaced verbatim so the admin sees exactly what the mail server
 * said (e.g. "535 Incorrect authentication data").
 */
class SmtpProvider implements EmailProvider {
  readonly name = "smtp";

  async send(msg: OutgoingEmail): Promise<SendResult> {
    const cfg = await loadStoredSmtpConfig();
    if (!smtpConfigured(cfg)) {
      return { accepted: false, provider: this.name, error: "SMTP server is not configured (Admin > Email centre > Settings)" };
    }
    try {
      const transport = await buildSmtpTransport(cfg!);
      const info = await transport.sendMail({
        from: smtpFromHeader(cfg!),
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        headers: msg.headers,
      });
      return { accepted: true, id: info.messageId, provider: this.name };
    } catch (e) {
      const err = e as { message?: string; code?: string; response?: string };
      const parts = [err.response || err.message || String(e)];
      if (err.code) parts.push(`[${err.code}]`);
      return { accepted: false, provider: this.name, error: parts.join(" ") };
    }
  }

  async status() {
    const cfg = await loadStoredSmtpConfig();
    if (!smtpConfigured(cfg)) {
      return { ok: false, detail: "No SMTP server configured yet - fill in the server details below (or set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS in .env and restart)." };
    }
    if (cfg!.username && !(await (await import("./smtp")).smtpUsable(cfg))) {
      const src = await smtpConfigSource();
      return {
        ok: false,
        detail:
          src === "database"
            ? `SMTP server ${cfg!.host}:${cfg!.port} is saved but the mailbox password is missing - enter the mailbox password below and save.`
            : `SMTP server ${cfg!.host}:${cfg!.port} is set in .env but SMTP_PASS (the mailbox password) is missing - add it and restart the app.`,
      };
    }
    try {
      const transport = await buildSmtpTransport(cfg!);
      await transport.verify();
      const enc = cfg!.security === "ssl" ? "SSL/TLS" : cfg!.security === "starttls" ? "STARTTLS" : "no encryption";
      const auth = cfg!.username ? `authenticated as ${cfg!.username}` : "without authentication";
      const src = await smtpConfigSource();
      return { ok: true, detail: `Connected to ${cfg!.host}:${cfg!.port} (${enc}, ${auth}, config from ${src}) - server ready to accept mail.` };
    } catch (e) {
      const err = e as { message?: string; response?: string; code?: string };
      return { ok: false, detail: `${err.response || err.message || String(e)}${err.code ? ` [${err.code}]` : ""}` };
    }
  }
}

let cached: { provider: EmailProvider; at: number } | null = null;

/**
 * Resolve the active provider.
 * Order: the admin panel choice (Admin > Email centre > Settings) wins;
 * EMAIL_PROVIDER env is the fallback; "auto" detects Resend via
 * RESEND_API_KEY, then a fully configured SMTP server, then sandbox.
 */
export async function activeProvider(): Promise<EmailProvider> {
  if (cached && Date.now() - cached.at < 30_000) return cached.provider;
  let provider: EmailProvider;
  const adminSetting = await getSetting<string>("email.provider", "auto");
  const envSetting = (process.env.EMAIL_PROVIDER || "auto").toLowerCase();
  const choice = adminSetting !== "auto" ? adminSetting : envSetting;

  if (choice === "smtp") {
    // A stored-but-unusable config (missing details, missing password, or a
    // loopback host left over from a development database) must not make
    // every email on the site fail with a raw socket or auth error - fall
    // back to the sandbox with a clearly-labelled status the admin panel
    // surfaces.
    if (!smtpUsable(await loadStoredSmtpConfig())) {
      provider = new SandboxProvider();
    } else {
      provider = new SmtpProvider();
    }
  } else if (choice === "resend" && process.env.RESEND_API_KEY) {
    provider = new ResendProvider(process.env.RESEND_API_KEY);
  } else if (choice === "resend") {
    provider = new SandboxProvider(); // requested but not configured - fall back safely
  } else {
    // Auto-detect: Resend when keyed, else own SMTP when usable, else sandbox.
    if (process.env.RESEND_API_KEY) {
      provider = new ResendProvider(process.env.RESEND_API_KEY);
    } else if (smtpUsable(await loadStoredSmtpConfig())) {
      provider = new SmtpProvider();
    } else {
      provider = new SandboxProvider();
    }
  }
  cached = { provider, at: Date.now() };
  return provider;
}

export function invalidateProviderCache(): void {
  cached = null;
}

export function siteUrl(): string {
  return SITE_URL;
}

export type { EmailProvider, OutgoingEmail, SendResult };
