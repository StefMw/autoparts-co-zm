// Email sending pipeline.
// Application events call sendTemplatedEmail() which:
//   1. loads the template (DB override, falling back to the registry)
//   2. respects notification preferences (unless the template is essential)
//   3. deduplicates via dedupeKey (never send the same event twice)
//   4. renders the branded layout with escaped variables
//   5. enqueues an EmailMessage row and kicks the queue worker
// Sending NEVER blocks the request - the worker delivers asynchronously
// with retries/backoff, and failures are visible in Admin > Emails.
import "server-only";
import { prisma } from "@/lib/db";
import { TEMPLATE_MAP, baseVars } from "./templates";
import { renderTemplate } from "./render";
import { wrapBrandedEmail } from "./layout";
import { activeProvider, siteUrl, fromHeader } from "./providers";
import { canEmailUser, getOrCreatePrefs, unsubscribeUrl } from "./prefs";
import type { EmailCategory, PrefKey, TemplateDef } from "./types";

const SUPPORT = "support@autoparts.co.zm";

export interface SendTemplateInput {
  templateKey: string;
  to: string;
  vars?: Record<string, unknown>;
  userId?: string | null;
  /** Idempotency: the same logical event (e.g. "welcome:user123") is only sent once. */
  dedupeKey?: string;
  /** Render as marketing email (adds List-Unsubscribe + unsubscribe footer). */
  marketing?: boolean;
  /** Send regardless of template "enabled" flag (security emails). */
  force?: boolean;
}

export interface SendTemplateResult {
  ok: boolean;
  messageId?: string;
  reason?: "template_missing" | "template_disabled" | "suppressed_by_preferences" | "duplicate" | "invalid_email";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendTemplatedEmail(input: SendTemplateInput): Promise<SendTemplateResult> {
  if (!input.to || !EMAIL_RE.test(input.to)) return { ok: false, reason: "invalid_email" };

  // 1. Template: DB (admin-edited) wins over registry default.
  const row = await prisma.emailTemplate.findUnique({ where: { key: input.templateKey } });
  const def: TemplateDef | undefined = row
    ? {
        key: row.key,
        category: row.category as EmailCategory,
        name: row.name,
        subject: row.subject,
        heading: row.heading,
        body: row.body,
        ctaText: row.ctaText || undefined,
        ctaUrl: row.ctaUrl || undefined,
        essential: row.essential,
        pref: TEMPLATE_MAP.get(row.key)?.pref ?? null,
      }
    : TEMPLATE_MAP.get(input.templateKey);
  if (!def) return { ok: false, reason: "template_missing" };
  if (row && !row.enabled && !input.force) return { ok: false, reason: "template_disabled" };

  // 2. Preferences. Essential templates (security, receipts) always send.
  const allowed = def.essential ? true : await canEmailUser(input.userId, def.pref ?? null);
  if (!allowed) {
    // Record the suppression for transparency, without queueing a send.
    await prisma.emailMessage.create({
      data: {
        templateKey: def.key,
        category: def.category === "ADMIN" ? "ADMIN" : "TRANSACTIONAL",
        toEmail: input.to,
        toUserId: input.userId || null,
        subject: `[suppressed] ${def.subject}`,
        html: "",
        status: "SUPPRESSED",
        payload: JSON.stringify({ vars: input.vars || {} }),
      },
    });
    return { ok: false, reason: "suppressed_by_preferences" };
  }

  // 3. Idempotency.
  if (input.dedupeKey) {
    const existing = await prisma.emailMessage.findUnique({ where: { dedupeKey: input.dedupeKey } });
    if (existing) return { ok: false, reason: "duplicate", messageId: existing.id };
  }

  // 4. Render with escaped variables.
  const vars: Record<string, unknown> = {
    ...baseVars(),
    customer_name: input.vars?.customer_name ?? "there",
  };
  const unsubscribeToken = input.userId ? (await getOrCreatePrefs(input.userId)).unsubscribeToken : null;
  if (unsubscribeToken) vars.unsubscribe_url = unsubscribeUrl(unsubscribeToken);
  Object.assign(vars, input.vars || {});

  const rendered = renderTemplate(def, vars as Record<string, string>);
  const headers: Record<string, string> = {};
  if (input.marketing && unsubscribeToken) {
    headers["List-Unsubscribe"] = `<${unsubscribeUrl(unsubscribeToken)}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  // 5. Enqueue; delivery happens on the background worker. A concurrent
  // same-dedupeKey enqueue resolves via the unique index — treat the winner
  // as the duplicate instead of surfacing P2002.
  let msg;
  try {
    msg = await prisma.emailMessage.create({
      data: {
        dedupeKey: input.dedupeKey || null,
        templateKey: def.key,
        category: input.marketing ? "MARKETING" : def.category === "ADMIN" ? "ADMIN" : "TRANSACTIONAL",
        toEmail: input.to,
        toUserId: input.userId || null,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        status: "QUEUED",
        payload: JSON.stringify({ vars: input.vars || {} }),
      },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002" && input.dedupeKey) {
      const winner = await prisma.emailMessage.findUnique({ where: { dedupeKey: input.dedupeKey } });
      return { ok: false, reason: "duplicate", messageId: winner?.id };
    }
    throw e;
  }
  kickWorker();
  return { ok: true, messageId: msg.id };
}

/** Render a raw branded email (no template row) straight into the queue. */
export async function sendRawEmail(opts: {
  to: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  fields?: [string, string][];
  ctaText?: string;
  ctaUrl?: string;
  toUserId?: string | null;
  templateKey?: string;
  essential?: boolean;
  dedupeKey?: string;
}): Promise<{ ok: boolean; messageId?: string; reason?: string }> {
  if (!EMAIL_RE.test(opts.to)) return { ok: false, reason: "invalid_email" };
  if (opts.dedupeKey) {
    const existing = await prisma.emailMessage.findUnique({ where: { dedupeKey: opts.dedupeKey } });
    if (existing) return { ok: false, reason: "duplicate", messageId: existing.id };
  }
  const html = wrapBrandedEmail({
    heading: opts.heading,
    bodyHtml: opts.bodyHtml,
    ctaText: opts.ctaText,
    ctaUrl: opts.ctaUrl,
    fields: opts.fields,
    vars: { support_email: SUPPORT },
    templateKey: opts.templateKey || "raw",
    category: "TRANSACTIONAL",
  });
  const msg = await prisma.emailMessage.create({
    data: {
      dedupeKey: opts.dedupeKey || null,
      templateKey: opts.templateKey || "raw",
      category: "TRANSACTIONAL",
      toEmail: opts.to,
      toUserId: opts.toUserId || null,
      subject: opts.subject,
      html,
      status: "QUEUED",
    },
  });
  kickWorker();
  return { ok: true, messageId: msg.id };
}

/** Send an admin alert, gated by per-event admin settings. */
export async function sendAdminAlert(eventKey: string, input: { templateKey: string; subjectVars?: Record<string, unknown>; vars?: Record<string, unknown>; dedupeKey?: string }): Promise<{ ok: boolean; reason?: string }> {
  const setting = await prisma.adminAlertSetting.findUnique({ where: { eventKey } });
  if (setting && !setting.enabled) return { ok: false, reason: "admin_alert_disabled" };
  const toSetting = (await import("@/lib/settings")).getSetting;
  const recipients = await toSetting<string[]>("email.admin_alerts_to", ["admin@autoparts.co.zm"]);
  const results = await Promise.all(
    recipients.map((to) =>
      sendTemplatedEmail({
        templateKey: input.templateKey,
        to,
        vars: input.vars,
        dedupeKey: input.dedupeKey ? `${input.dedupeKey}:${to}` : undefined,
        force: true,
      })
    )
  );
  return results.some((r) => r.ok) ? { ok: true } : { ok: false, reason: results[0]?.reason };
}

/**
 * Fire-and-forget queue kick. Uses next/server `after()` when available
 * so the worker runs after the response is flushed; the interval worker
 * in instrumentation.ts is the safety net.
 */
export function kickWorker(): void {
  void (async () => {
    try {
      const { after } = await import("next/server");
      after(async () => {
        const { processEmailQueue } = await import("./worker");
        await processEmailQueue().catch(() => {});
      });
    } catch {
      // outside a request context (e.g. cron route) - interval worker handles it
    }
  })();
}
