"use server";

import { revalidatePath } from "next/cache";
import { requireAdminFor } from "../auth-helpers";
import { prisma } from "@/lib/db";
import { sendTemplatedEmail, kickWorker } from "@/lib/email/send";
import { renderTemplate } from "@/lib/email/render";
import { TEMPLATES } from "@/lib/email/templates";
import { setSetting, getSetting } from "@/lib/settings";
import { activeProvider, invalidateProviderCache } from "@/lib/email/providers";
import { saveSmtpConfig, type SmtpSecurity } from "@/lib/email/smtp";

export async function adminSaveTemplateAction(input: {
  key: string;
  subject: string;
  heading: string;
  body: string;
  ctaText?: string;
  ctaUrl?: string;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdminFor(null);
  const tpl = TEMPLATES.find((t) => t.key === input.key);
  if (!tpl) return { ok: false, error: "Unknown template" };
  await prisma.emailTemplate.update({
    where: { key: input.key },
    data: {
      subject: input.subject,
      heading: input.heading,
      body: input.body,
      ctaText: input.ctaText || null,
      ctaUrl: input.ctaUrl || null,
    },
  });
  revalidatePath("/admin/emails/templates");
  revalidatePath(`/admin/emails/templates/${input.key}`);
  return { ok: true };
}

export async function adminToggleTemplateAction(key: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor(null);
  const row = await prisma.emailTemplate.findUnique({ where: { key } });
  if (!row) return { ok: false, error: "Unknown template" };
  if (!enabled && row.essential) return { ok: false, error: "Essential security/billing emails cannot be disabled" };
  await prisma.emailTemplate.update({ where: { key }, data: { enabled } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: enabled ? "email.template.enabled" : "email.template.disabled", entityType: "EmailTemplate", entityId: key } });
  revalidatePath("/admin/emails/templates");
  return { ok: true };
}

export async function adminResetTemplateAction(key: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdminFor(null);
  const tpl = TEMPLATES.find((t) => t.key === key);
  if (!tpl) return { ok: false, error: "Unknown template" };
  await prisma.emailTemplate.update({
    where: { key },
    data: { subject: tpl.subject, heading: tpl.heading, body: tpl.body, ctaText: tpl.ctaText || null, ctaUrl: tpl.ctaUrl || null },
  });
  revalidatePath(`/admin/emails/templates/${key}`);
  return { ok: true };
}

export async function adminSendTestEmailAction(key: string, to: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdminFor(null);
  if (!to.includes("@")) return { ok: false, error: "Enter a valid email address" };
  const result = await sendTemplatedEmail({
    templateKey: key,
    to,
    dedupeKey: `test:${key}:${Date.now()}`,
    force: true,
    vars: sampleVars(),
  });
  kickWorker();
  if (!result.ok) return { ok: false, error: result.reason || "Could not queue test email" };
  return { ok: true };
}

export async function adminResendEmailAction(messageId: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdminFor(null);
  const msg = await prisma.emailMessage.findUnique({ where: { id: messageId } });
  if (!msg) return { ok: false, error: "Message not found" };
  if (msg.status === "SENT") return { ok: false, error: "This email was already delivered" };
  await prisma.emailMessage.update({
    where: { id: messageId },
    data: { status: "QUEUED", attempts: 0, nextAttemptAt: new Date(), lastError: null },
  });
  kickWorker();
  revalidatePath("/admin/emails/logs");
  return { ok: true };
}

export async function adminToggleAlertEventAction(eventKey: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> {
  await requireAdminFor(null);
  await prisma.adminAlertSetting.upsert({
    where: { eventKey },
    update: { enabled },
    create: { eventKey, enabled },
  });
  revalidatePath("/admin/emails/settings");
  return { ok: true };
}

export async function adminSaveEmailSettingsAction(input: {
  provider: string;
  adminRecipients: string;
  smtp?: {
    host: string;
    port: string;
    security: string;
    username: string;
    password?: string;
    fromName: string;
    fromEmail: string;
  };
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor(null);
  if (!["auto", "resend", "sandbox", "smtp"].includes(input.provider)) return { ok: false, error: "Unknown provider" };
  if (input.provider === "smtp") {
    if (!input.smtp) return { ok: false, error: "Fill in the SMTP server details before selecting your own server" };
    const saved = await saveSmtpConfig({
      host: input.smtp.host,
      port: Number(input.smtp.port),
      security: (input.smtp.security || "starttls") as SmtpSecurity,
      username: input.smtp.username,
      password: input.smtp.password ?? null,
      fromName: input.smtp.fromName,
      fromEmail: input.smtp.fromEmail,
    });
    if (!saved.ok) return saved;
  }
  await setSetting("email.provider", input.provider);
  const recipients = input.adminRecipients.split(/[,;\s]+/).map((e) => e.trim()).filter((e) => e.includes("@"));
  if (recipients.length === 0) return { ok: false, error: "Add at least one admin recipient email" };
  await setSetting("email.admin_alerts_to", recipients);
  invalidateProviderCache();
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "email.settings.saved", entityType: "PlatformSetting", entityId: `email.provider=${input.provider}` },
  });
  revalidatePath("/admin/emails/settings");
  return { ok: true };
}

/**
 * Immediately send a test email through the configured delivery provider
 * (bypassing the queue) and report the raw provider response, so a wrong
 * SMTP host/port/password can be diagnosed straight from the admin panel.
 */
export async function adminTestEmailServerAction(to: string): Promise<{ ok: boolean; error?: string; detail?: string }> {
  await requireAdminFor(null);
  const addr = to.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) return { ok: false, error: "Enter a valid email address" };
  const provider = await activeProvider();
  const now = new Date().toLocaleString("en-ZM", { timeZone: "Africa/Lusaka" });
  const result = await provider.send({
    to: addr,
    subject: "Autoparts.co.zm - email server test",
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">
      <h2 style="margin:0 0 8px;font-size:20px;">Email server test</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#4b5563;">This is a test message from your Autoparts.co.zm admin panel. If you can read this in your inbox, your email server settings work.</p>
      <table style="font-size:13px;color:#374151;background:#f9fafb;border-radius:8px;padding:12px;" cellpadding="8">
        <tr><td><b>Provider</b></td><td>${provider.name === "smtp" ? "Your own SMTP server" : provider.name}</td></tr>
        <tr><td><b>Sent at</b></td><td>${now}</td></tr>
      </table>
    </div>`,
    text: `Autoparts.co.zm email server test - sent ${now} via ${provider.name}. If you received this, your email settings work.`,
    headers: { "X-Autoparts-Test": "true" },
  });
  if (!result.accepted) {
    return { ok: false, error: `${provider.name === "smtp" ? "SMTP" : "Provider"} error: ${humaniseSmtpError(result.error)}`, detail: provider.name };
  }
  return { ok: true, detail: `Test email sent to ${addr} via ${provider.name === "smtp" ? "your SMTP server" : provider.name}. It should arrive within a minute - also check spam.` };
}

/** Translate raw socket/SMTP failures into guidance the admin can act on. */
function humaniseSmtpError(raw?: string): string {
  const e = raw || "unknown failure";
  if (/ECONNREFUSED/i.test(e)) {
    return `${e} - the server refused the connection. The host or port is wrong, or the mail server blocks this network. Check the "Outgoing server (SMTP)" hostname and port from your email provider (e.g. imbra.email, port 465 with SSL/TLS) and save again.`;
  }
  if (/ETIMEDOUT|ESOCKET|timeout/i.test(e)) {
    return `${e} - the mail server did not answer in time. Verify the host name and port, and that the port matches the encryption mode (SSL/TLS -> 465, STARTTLS -> 587). A firewall on the hosting network may also block the port.`;
  }
  if (/ENOTFOUND|EAI_AGAIN/i.test(e)) {
    return `${e} - the host name could not be resolved. Check for typos in the mail server host.`;
  }
  if (/535|auth|authentication|invalid login|credentials/i.test(e)) {
    return `${e} - the mail server rejected the username/password. Use the full mailbox address as the username (e.g. noreply@autoparts.co.zm) and the mailbox password from your hosting panel.`;
  }
  if (/certificate|self[- ]signed|SSL|TLS/i.test(e)) {
    return `${e} - a TLS problem occurred. Make sure the encryption mode matches the port (SSL/TLS -> 465, STARTTLS -> 587).`;
  }
  if (/550|553|554|relay|denied/i.test(e)) {
    return `${e} - the server refused the message. The From email must be a real mailbox on that mail server, and the username must be that same mailbox.`;
  }
  return e;
}

export async function emailAdminMeta() {
  const provider = await activeProvider();
  const status = await provider.status();
  const recipients = await getSetting<string[]>("email.admin_alerts_to", ["admin@autoparts.co.zm"]);
  const providerSetting = await getSetting<string>("email.provider", "auto");
  return { provider, status, recipients, providerSetting };
}

function sampleVars(): Record<string, string> {
  return {
    customer_name: "Chanda Mwansa",
    business_name: "Autoparts.co.zm",
    support_email: "support@autoparts.co.zm",
    site_url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    currency: "ZMW",
    amount: "K1,250",
    plan_name: "Business plan",
    expiry_date: new Date(Date.now() + 7 * 86_400_000).toLocaleDateString("en-ZM", { day: "numeric", month: "long", year: "numeric" }),
    listing_title: "Toyota Hilux 2016 Front Brake Pads",
    listing_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/spare-parts`,
    receipt_number: "RCP-DEMO-123456",
    receipt_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/receipt/RCP-DEMO-123456`,
    receipt_pdf_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/receipts/RCP-DEMO-123456/pdf`,
    payment_reference: "AP-20260101-DEMO01",
    method_label: "Airtel Money",
    booking_reference: "BK-DEMO01",
    invoice_ref: "INV-DEMO01",
    reason: "Sample reason shown in previews and tests.",
    otp_code: "482913",
    verification_code: "482913",
    verification_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/verify`,
    reset_code: "abcd1234demo",
    reset_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/reset-password?token=abcd1234demo`,
    changed_at: new Date().toLocaleString("en-ZM"),
    device: "Chrome on Windows (Lusaka)",
    login_at: new Date().toLocaleString("en-ZM"),
    new_email: "new.address@example.com",
    new_phone: "+260977123456",
  };
}

export async function previewTemplateHtml(key: string): Promise<string> {
  await requireAdminFor(null);
  const row = TEMPLATES.find((t) => t.key === key);
  if (!row) return "<p>Unknown template</p>";
  const rendered = renderTemplate(row, sampleVars() as Record<string, string>);
  return rendered.html;
}
