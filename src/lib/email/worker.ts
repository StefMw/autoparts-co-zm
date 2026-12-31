// Email queue worker + platform cron jobs.
// Started by src/instrumentation.ts (one interval per server) and also
// tickable manually via /api/cron/tick. All jobs are idempotent and
// safe to run repeatedly.
//
// Email delivery: exponential backoff, configurable max attempts,
// dead-letter status after the final failure, full event history.
// Cron scans: payment expiry, subscription
// reminders, listing expiry, booking reminders, review requests, low
// lead credits, reconciliation, provider health.
import "server-only";
import { prisma } from "@/lib/db";
import { activeProvider, invalidateProviderCache, siteUrl } from "./providers";
import { TEMPLATES } from "./templates";
import { sendAdminAlert } from "./send";

const g = globalThis as unknown as {
  __apEmailWorker?: boolean;
  __apEmailBusy?: boolean;
  __apCronLast?: Record<string, number>;
};

// ---------------- Bootstrap: seed templates, alert settings, provider configs ----------------
export async function bootstrap(): Promise<void> {
  for (const tpl of TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { key: tpl.key },
      update: {
        category: tpl.category,
        name: tpl.name,
        // Never overwrite admin edits to subject/heading/body/cta on restart.
      },
      create: {
        key: tpl.key,
        category: tpl.category,
        name: tpl.name,
        subject: tpl.subject,
        heading: tpl.heading,
        body: tpl.body,
        ctaText: tpl.ctaText || null,
        ctaUrl: tpl.ctaUrl || null,
        essential: tpl.essential || false,
        enabled: true,
        variables: JSON.stringify(tpl.variables || []),
      },
    });
  }
  await prisma.paymentProviderConfig.upsert({
    where: { code: "FLUTTERWAVE" },
    update: {},
    create: {
      code: "FLUTTERWAVE",
      name: "Flutterwave",
      enabled: true,
      mode: "test",
      supportedMethods: JSON.stringify(["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"]),
      connectionStatus: "SANDBOX",
    },
  });
  await prisma.paymentProviderConfig.upsert({
    where: { code: "ZYNLEPAY" },
    update: {},
    create: {
      code: "ZYNLEPAY",
      name: "ZynlePay",
      enabled: true,
      mode: "test",
      supportedMethods: JSON.stringify(["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"]),
      connectionStatus: "SANDBOX",
    },
  });
  await prisma.paymentProviderConfig.upsert({
    where: { code: "DPO" },
    update: {},
    create: {
      code: "DPO",
      name: "DPO Pay (Zambia)",
      enabled: true,
      mode: "test",
      supportedMethods: JSON.stringify(["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"]),
      connectionStatus: "SANDBOX",
    },
  });
  const alertEvents = [
    "verification_application", "suspicious_activity", "fraud_report", "payment_webhook_failure",
    "repeated_payment_failures", "unusual_payment_activity", "new_advertiser", "new_campaign",
    "refund_request", "support_ticket", "critical_error", "reconciliation_mismatch", "provider_down",
  ];
  for (const eventKey of alertEvents) {
    await prisma.adminAlertSetting.upsert({ where: { eventKey }, update: {}, create: { eventKey, enabled: true } });
  }
  const { ensurePaymentSettings } = await import("@/lib/payments/config");
  await ensurePaymentSettings();
}

// ---------------- Email queue ----------------
export async function processEmailQueue(limit = 15): Promise<number> {
  await reapStuckSending().catch(() => {});
  invalidateProviderCache();
  const now = new Date();
  const due = await prisma.emailMessage.findMany({
    where: { status: { in: ["QUEUED", "FAILED"] }, nextAttemptAt: { lte: now } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let sent = 0;
  for (const d of due) {
    sent += (await processOne(d.id)) ? 1 : 0;
  }
  return sent;
}

async function reapStuckSending(): Promise<void> {
  // A crash between claim and result leaves rows in SENDING forever; reclaim
  // them after a generous 5-minute window so they are retried.
  const cutoff = new Date(Date.now() - 5 * 60_000);
  const stuck = await prisma.emailMessage.updateMany({
    where: { status: "SENDING", createdAt: { lt: cutoff } },
    data: { status: "FAILED", lastError: "Reclaimed: send timed out (worker restart)" },
  });
  if (stuck.count > 0) console.log(`[email] reclaimed ${stuck.count} stuck SENDING message(s)`);
}

async function processOne(id: string): Promise<boolean> {
  // Claim atomically: only one worker wins.
  const claimed = await prisma.emailMessage.updateMany({
    where: { id, status: { in: ["QUEUED", "FAILED"] } },
    data: { status: "SENDING" },
  });
  if (claimed.count === 0) return false;
  const msg = await prisma.emailMessage.findUnique({ where: { id } });
  if (!msg) return false;

  const provider = await activeProvider();
  const result = await provider.send({
    to: msg.toEmail,
    subject: msg.subject,
    html: msg.html,
    text: msg.text || "",
    headers: {},
    toUserId: msg.toUserId,
  });

  if (result.accepted) {
    await prisma.emailMessage.update({
      where: { id },
      data: { status: "SENT", provider: result.provider, providerMessageId: result.id || null, sentAt: new Date(), attempts: { increment: 1 }, lastError: null },
    });
    await addEvent(id, "SENT", { provider: result.provider, providerId: result.id });
    // Sandbox provider reports delivery immediately; real providers report via webhook.
    if (provider.name === "sandbox") {
      await prisma.emailMessage.update({ where: { id }, data: { deliveredAt: new Date() } });
      await addEvent(id, "DELIVERED", { simulated: true });
    }
    return true;
  }

  const attempts = msg.attempts + 1;
  const dead = attempts >= msg.maxAttempts;
  // Exponential backoff: 30s, 60s, 120s, 240s... capped at 10 minutes.
  const backoffMs = Math.min(30_000 * Math.pow(2, attempts - 1), 600_000);
  await prisma.emailMessage.update({
    where: { id },
    data: {
      status: dead ? "DEAD" : "FAILED",
      attempts,
      lastError: result.error || "Unknown provider error",
      nextAttemptAt: new Date(Date.now() + backoffMs),
    },
  });
  await addEvent(id, "FAILED", { error: result.error, attempt: attempts, provider: result.provider });
  if (dead) {
    // Dead-letter notice to admins (rate-limited by dedupeKey).
    await sendAdminAlert("critical_error", {
      templateKey: "admin.critical_error",
      vars: { component: "email-queue", error: `Email ${id} to ${msg.toEmail} dead-lettered after ${attempts} attempts: ${result.error}`, event_time: new Date().toISOString() },
      dedupeKey: `email-dead-${id}`,
    }).catch(() => {});
  }
  return false;
}

export async function addEvent(messageId: string, type: string, meta?: Record<string, unknown>): Promise<void> {
  await prisma.emailEvent.create({ data: { messageId, type, meta: meta ? JSON.stringify(meta) : null } });
}

// ---------------- Payment expiry ----------------
async function expireStalePayments(): Promise<void> {
  const now = new Date();
  const stale = await prisma.payment.findMany({
    where: { status: { in: ["CREATED", "INITIATED", "AWAITING_CUSTOMER_ACTION", "PENDING"] }, expiresAt: { lte: now } },
    take: 50,
  });
  const { transitionPayment } = await import("@/lib/payments/service");
  for (const p of stale) {
    await transitionPayment(p.id, "EXPIRED", "system", { reason: "Payment window elapsed" }).catch(() => {});
  }
}

// ---------------- Subscription reminders ----------------
async function subscriptionReminders(): Promise<void> {
  const now = new Date();
  const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
  const subs = await prisma.subscription.findMany({
    where: { status: "ACTIVE", currentPeriodEnd: { gte: now, lte: day(8) } },
    include: { plan: true, user: true },
  });
  const { sendTemplatedEmail } = await import("./send");
  for (const s of subs) {
    const daysLeft = Math.ceil((s.currentPeriodEnd.getTime() - now.getTime()) / 86_400_000);
    const key = daysLeft <= 0 ? "billing.subscription_expired" : daysLeft === 1 ? "billing.subscription_expiring_1" : daysLeft <= 3 ? "billing.subscription_expiring_3" : "billing.subscription_expiring_7";
    if (daysLeft > 7) continue;
    const today = now.toISOString().slice(0, 10);
    await sendTemplatedEmail({
      templateKey: key,
      to: s.user.email,
      userId: s.user.id,
      dedupeKey: `sub-reminder:${s.id}:${key}:${today}`,
      vars: {
        customer_name: s.user.name,
        plan_name: s.plan.name,
        expiry_date: s.currentPeriodEnd.toLocaleDateString("en-ZM", { day: "numeric", month: "long", year: "numeric" }),
      },
    }).catch(() => {});
  }
  const expired = await prisma.subscription.findMany({
    where: { status: "ACTIVE", currentPeriodEnd: { lt: now } },
    include: { plan: true, user: true },
    take: 50,
  });
  for (const s of expired) {
    await prisma.subscription.update({ where: { id: s.id }, data: { status: "EXPIRED" } });
    await sendTemplatedEmail({
      templateKey: "billing.subscription_expired",
      to: s.user.email,
      userId: s.user.id,
      dedupeKey: `sub-expired:${s.id}`,
      vars: { customer_name: s.user.name, plan_name: s.plan.name, expiry_date: s.currentPeriodEnd.toLocaleDateString("en-ZM") },
    }).catch(() => {});
    await prisma.notification.create({ data: { userId: s.user.id, type: "SUBSCRIPTION", title: "Subscription expired", body: `${s.plan.name} has expired.`, link: "/dashboard/billing" } });
  }
}

// ---------------- Listing expiry ----------------
async function listingExpiryScan(): Promise<void> {
  const now = new Date();
  const soon = new Date(now.getTime() + 3 * 86_400_000);
  const { sendTemplatedEmail } = await import("./send");
  const expiring = await prisma.product.findMany({
    where: { status: "ACTIVE", expiresAt: { gte: now, lte: soon } },
    include: { seller: { include: { user: true } }, yard: { include: { user: true } } },
    take: 100,
  });
  for (const p of expiring) {
    const owner = p.seller?.user || p.yard?.user;
    if (!owner) continue;
    const today = now.toISOString().slice(0, 10);
    await sendTemplatedEmail({
      templateKey: "seller.listing_expiring",
      to: owner.email,
      userId: owner.id,
      dedupeKey: `listing-expiring:${p.id}:${today}`,
      vars: { customer_name: owner.name, listing_title: p.title, expiry_date: (p.expiresAt || now).toLocaleDateString("en-ZM", { day: "numeric", month: "long" }) },
    }).catch(() => {});
  }
  const expired = await prisma.product.findMany({
    where: { status: "ACTIVE", expiresAt: { lt: now } },
    include: { seller: { include: { user: true } }, yard: { include: { user: true } } },
    take: 100,
  });
  for (const p of expired) {
    await prisma.product.update({ where: { id: p.id }, data: { status: "EXPIRED" } });
    const owner = p.seller?.user || p.yard?.user;
    if (!owner) continue;
    await sendTemplatedEmail({
      templateKey: "seller.listing_expired",
      to: owner.email,
      userId: owner.id,
      dedupeKey: `listing-expired:${p.id}`,
      vars: { customer_name: owner.name, listing_title: p.title },
    }).catch(() => {});
  }
}

// ---------------- Booking reminders + review requests ----------------
async function bookingScans(): Promise<void> {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 86_400_000);
  const { sendTemplatedEmail } = await import("./send");
  const upcoming = await prisma.booking.findMany({
    where: { status: { in: ["CONFIRMED", "ACCEPTED"] }, scheduledFor: { gte: now, lte: in24h } },
    include: { customer: true, mechanic: { include: { user: true } }, garage: { include: { user: true } }, category: true },
    take: 100,
  });
  for (const b of upcoming) {
    const providerName = b.mechanic?.user?.name || b.garage?.user?.name || "your provider";
    const when = (b.scheduledFor || now).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" });
    await sendTemplatedEmail({
      templateKey: "buyer.booking_reminder",
      to: b.customer.email,
      userId: b.customer.id,
      dedupeKey: `booking-reminder:${b.id}:${now.toISOString().slice(0, 10)}`,
      vars: { customer_name: b.customer.name, service_name: b.category?.name || "Vehicle service", provider_name: providerName, preferred_date: when, booking_reference: b.ref, booking_url: `${siteUrlStr()}/dashboard/bookings` },
    }).catch(() => {});
  }
  // Review requests: completed in the last 48h, no review yet.
  const since = new Date(now.getTime() - 48 * 86_400_000);
  const completed = await prisma.booking.findMany({
    where: { status: "COMPLETED", completedAt: { gte: since } },
    include: { customer: true, mechanic: { include: { user: true } }, garage: { include: { user: true } }, reviews: true },
    take: 100,
  });
  for (const b of completed) {
    if (b.reviews.length > 0) continue;
    const providerName = b.mechanic?.user?.name || b.garage?.user?.name || "the provider";
    await sendTemplatedEmail({
      templateKey: "buyer.review_request",
      to: b.customer.email,
      userId: b.customer.id,
      dedupeKey: `review-request:${b.id}`,
      vars: { customer_name: b.customer.name, provider_name: providerName, completed_at: (b.completedAt || now).toLocaleDateString("en-ZM"), review_url: `${siteUrlStr()}/dashboard/bookings` },
    }).catch(() => {});
  }
}

// ---------------- Low lead credits ----------------
async function leadCreditsLowScan(): Promise<void> {
  const { leadBalance } = await import("@/lib/fulfil");
  const { sendTemplatedEmail } = await import("./send");
  const sellers = await prisma.user.findMany({
    where: { role: { in: ["SELLER", "BREAKING_YARD"] }, accountStatus: "ACTIVE" },
    take: 200,
  });
  for (const u of sellers) {
    const balance = await leadBalance(u.id);
    if (balance > 2) continue;
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    await sendTemplatedEmail({
      templateKey: "billing.leads_low",
      to: u.email,
      userId: u.id,
      dedupeKey: `leads-low:${u.id}:${weekAgo}`,
      vars: { customer_name: u.name, balance: String(balance) },
    }).catch(() => {});
  }
}

// ---------------- Reconciliation + provider health ----------------
async function reconciliationAndHealth(): Promise<void> {
  const { runReconciliation, checkProviderHealth } = await import("@/lib/payments/service");
  await runReconciliation().catch(() => {});
  await checkProviderHealth().catch(() => {});
}

function siteUrlStr(): string {
  return siteUrl();
}

// ---------------- Cron scheduler ----------------
const CRON_INTERVALS: Record<string, number> = {
  subscriptionReminders: 3_600_000, // hourly; dedupeKeys make emails daily
  listingExpiry: 3_600_000,
  bookingScans: 1_800_000, // 30 min
  leadCreditsLow: 6 * 3_600_000,
  reconciliation: 900_000, // 15 min
  health: 300_000, // 5 min
};

async function runCron(name: string, fn: () => Promise<void>): Promise<void> {
  const last = g.__apCronLast?.[name] || 0;
  if (Date.now() - last < (CRON_INTERVALS[name] || 3_600_000)) return;
  g.__apCronLast = { ...(g.__apCronLast || {}), [name]: Date.now() };
  await fn().catch((e) => {
    sendAdminAlert("critical_error", {
      templateKey: "admin.critical_error",
      vars: { component: `cron:${name}`, error: String(e).slice(0, 500), event_time: new Date().toISOString() },
      dedupeKey: `cron-error:${name}:${Math.floor(Date.now() / 3_600_000)}`,
    }).catch(() => {});
  });
}

/** One worker tick: fast jobs every time, heavier jobs on their schedule. */
export async function tick(): Promise<void> {
  if (g.__apEmailBusy) return;
  g.__apEmailBusy = true;
  try {
    await processEmailQueue().catch(() => {});
    await expireStalePayments().catch(() => {});
    await runCron("subscriptionReminders", subscriptionReminders);
    await runCron("listingExpiry", listingExpiryScan);
    await runCron("bookingScans", bookingScans);
    await runCron("leadCreditsLow", leadCreditsLowScan);
    await runCron("reconciliation", reconciliationAndHealth);
    await runCron("health", reconciliationAndHealth);
  } finally {
    g.__apEmailBusy = false;
  }
}
