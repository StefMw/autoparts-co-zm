// SMTP (own email server) configuration.
// Stored as a single encrypted PlatformSetting row ("email.smtp") so the
// administrator can point the platform at any mail server - cPanel/Plesk
// mailbox, Gmail workspace, Zoho, a VPS MTA - directly from
// Admin > Email centre > Settings, with no code deployment and no .env edit.
//
// The mailbox password is encrypted at rest with AES-256-GCM
// (APP_ENCRYPTION_KEY) via the same helper used for payment provider
// credentials, and is never returned to the browser - the admin form
// shows a masked placeholder and an empty field keeps the saved password.
import "server-only";
import { getSetting, setSetting } from "@/lib/settings";
import { encryptJson, decryptJson } from "@/lib/payments/crypto";

export type SmtpSecurity = "none" | "starttls" | "ssl";

export interface SmtpConfigInput {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  /** Plain password as typed in the admin form. null = keep saved password. */
  password?: string | null;
  fromName: string;
  fromEmail: string;
}

export interface StoredSmtpConfig {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  /** AES-256-GCM envelope of the mailbox password. */
  passwordEnc: string | null;
  fromName: string;
  fromEmail: string;
}

const KEY = "email.smtp";

/**
 * Loopback hosts can never work from a hosted website: the mail server would
 * be the web server itself, which does not run one. This guard exists because
 * a stored loopback config (e.g. from local testing) made the live site fail
 * every send with "connect ECONNREFUSED 127.0.0.1:2525". Set
 * ALLOW_LOCAL_SMTP=1 only when developing against a local mail sink.
 */
export function isLoopbackHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]" || h === "0.0.0.0";
}

function localSmtpAllowed(): boolean {
  return process.env.ALLOW_LOCAL_SMTP === "1";
}

export const SMTP_SECURITY_LABELS: Record<SmtpSecurity, string> = {
  none: "No encryption (port 25/2525 - local networks only)",
  starttls: "STARTTLS - normal port 587 (recommended)",
  ssl: "SSL/TLS - legacy port 465",
};

/**
 * SMTP details straight from environment variables (.env on the hosting).
 * This is the zero-panel setup path: the hosting .env only needs
 *   SMTP_HOST=imbra.email
 *   SMTP_PORT=465
 *   SMTP_SECURITY=ssl
 *   SMTP_USER=no-reply@autoparts.co.zm
 *   SMTP_PASS=<mailbox password>
 * and restart. The admin panel (database) configuration always wins when
 * present, so either place can be used to manage the credentials.
 */
export function envSmtpConfig(): StoredSmtpConfig | null {
  const host = (process.env.SMTP_HOST || "").trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 0);
  const security = (process.env.SMTP_SECURITY || "ssl").trim().toLowerCase();
  const username = (process.env.SMTP_USER || "").trim();
  const password = (process.env.SMTP_PASS || "").trim();
  const fromEmail = (process.env.SMTP_FROM_EMAIL || username || "noreply@autoparts.co.zm").trim().toLowerCase();
  return {
    host,
    port: Number.isInteger(port) && port > 0 && port <= 65535 ? port : 465,
    security: security === "starttls" || security === "none" ? security : "ssl",
    username,
    // Held in memory only - never written to the database from env.
    passwordEnc: null,
    fromName: (process.env.SMTP_FROM_NAME || "Autoparts.co.zm").trim(),
    fromEmail,
    __envPassword: password || null,
  } as StoredSmtpConfig & { __envPassword?: string | null };
}

export async function loadStoredSmtpConfig(): Promise<StoredSmtpConfig | null> {
  const cfg = await getSetting<StoredSmtpConfig | null>(KEY, null);
  if (cfg && typeof cfg === "object" && cfg.host) {
    // A loopback host saved in a previous environment (e.g. a development
    // database shipped to hosting) would make every send fail with
    // ECONNREFUSED. Ignore it outside explicit local-development setups so
    // delivery falls back safely instead of erroring on every email.
    if (!isLoopbackHost(cfg.host) || localSmtpAllowed()) return cfg;
  }
  // No usable database config - fall back to .env SMTP_* variables.
  const envCfg = envSmtpConfig();
  if (envCfg && isLoopbackHost(envCfg.host) && !localSmtpAllowed()) return null;
  return envCfg;
}

/**
 * Decrypt the mailbox password (null when absent/unreadable).
 * An environment-provided config carries its password alongside (never
 * encrypted because it never touches the database).
 */
export function smtpPassword(cfg: StoredSmtpConfig | null): string | null {
  if (!cfg) return null;
  const envPwd = (cfg as StoredSmtpConfig & { __envPassword?: string | null }).__envPassword;
  if (envPwd) return envPwd;
  if (!cfg.passwordEnc) return null;
  const dec = decryptJson<{ p: string }>(cfg.passwordEnc);
  return dec?.p ?? null;
}

/** True when enough is configured to attempt a real SMTP connection. */
export function smtpConfigured(cfg: StoredSmtpConfig | null): boolean {
  return !!(cfg && cfg.host && cfg.port);
}

/**
 * True when the config can realistically deliver mail: host + port and
 * either no username (server allows anonymous relay) or a password.
 * Used for provider selection so a half-finished config (host saved,
 * password not yet entered) falls back to the sandbox instead of
 * failing every single send with "535 authentication required".
 */
export function smtpUsable(cfg: StoredSmtpConfig | null): boolean {
  if (!smtpConfigured(cfg)) return false;
  if (!cfg!.username) return true;
  return !!smtpPassword(cfg);
}

/** Where the active SMTP details come from - for admin status display. */
export async function smtpConfigSource(): Promise<"database" | "environment" | "none"> {
  const cfg = await getSetting<StoredSmtpConfig | null>(KEY, null);
  if (cfg && typeof cfg === "object" && cfg.host && (!isLoopbackHost(cfg.host) || localSmtpAllowed())) return "database";
  return envSmtpConfig() ? "environment" : "none";
}

export function smtpFromHeader(cfg: StoredSmtpConfig): string {
  const name = (cfg.fromName || "Autoparts.co.zm").replace(/["<>]/g, "").trim();
  return `${name} <${cfg.fromEmail}>`;
}

export async function saveSmtpConfig(input: SmtpConfigInput): Promise<{ ok: boolean; error?: string }> {
  const host = input.host.trim();
  if (!host || /\s/.test(host)) return { ok: false, error: "SMTP server host is required (e.g. imbra.email)" };
  if (isLoopbackHost(host) && !localSmtpAllowed()) {
    return {
      ok: false,
      error: "The mail server host cannot be 127.0.0.1/localhost - that points back at the web server itself, which does not run a mail server. Use the outgoing (SMTP) hostname from your email provider, e.g. imbra.email.",
    };
  }
  const port = Number(input.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, error: "SMTP port must be between 1 and 65535" };
  if (!["none", "starttls", "ssl"].includes(input.security)) return { ok: false, error: "Unknown encryption mode" };
  const fromEmail = input.fromEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail)) return { ok: false, error: "From email address is not valid" };

  const existing = await loadStoredSmtpConfig();
  let passwordEnc: string | null = existing?.passwordEnc ?? null;
  if (input.password != null && input.password !== "") {
    passwordEnc = encryptJson({ p: input.password });
  }
  if (input.username.trim() && !passwordEnc) {
    return { ok: false, error: "Enter the mailbox password (or clear the username to send without authentication)" };
  }

  await setSetting(KEY, {
    host,
    port,
    security: input.security,
    username: input.username.trim(),
    passwordEnc,
    fromName: (input.fromName || "Autoparts.co.zm").trim(),
    fromEmail,
  } satisfies StoredSmtpConfig);
  return { ok: true };
}

/**
 * Build a nodemailer transport from the saved configuration.
 * nodemailer is imported lazily so the rest of the email stack (and any
 * test tooling) can load this module without the dependency present.
 */
export async function buildSmtpTransport(cfg: StoredSmtpConfig) {
  const nodemailer = (await import("nodemailer")).default;
  const password = smtpPassword(cfg);
  const secure = cfg.security === "ssl";
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure,
    // STARTTLS = connect in the clear then upgrade; "none" stays plain.
    requireTLS: cfg.security === "starttls",
    ignoreTLS: cfg.security === "none",
    auth: cfg.username && password ? { user: cfg.username, pass: password } : undefined,
    tls: { rejectUnauthorized: false }, // accept self-signed certificates on own mail servers
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
}
