// Payment service - the provider-independent orchestration layer.
//
//   Checkout (browser)
//        |  never talks to gateway APIs directly
//        v
//   initiatePayment()  --> Payment Method Resolver --> Provider Routing
//        |                                                Engine (capability,
//        |                                                health, failover)
//        v
//   PaymentProviderAdapter (Flutterwave / ZynlePay / DPO - live gateways only)
//        |
//        v
//   Webhook Processor (signature-verified, idempotent) + Verification
//   Service (server-side) --> Transaction Ledger (immutable events)
//        |
//        v
//   fulfilPayment() - the ONLY path that activates paid services.
//
// Security: every success is verified server-side; webhook signatures
// are validated; redirect parameters are never trusted; terminal
// transaction states are immutable; amounts/currencies are validated;
// an uncertain (pending) charge is never re-charged on another provider.
import "server-only";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { getAdapter, isProviderLive, isProviderDown, type ChargeResult } from "./providers";
import { getEnabledMethods, getPurposeSettings, getRouting, getGlobalPaymentSettings, methodLabel } from "./config";
import { emitPaymentReceipt, emitPaymentFailed, emitAdminAlert, emitSuspiciousActivity } from "@/lib/email/events";
import { formatKwacha, paymentRef as newRef, receiptNumber as newReceiptNumber } from "@/lib/money";
import type { Payment, PaymentMethod, PaymentPurpose, PaymentStatus } from "@prisma/client";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const TERMINAL_STATES: PaymentStatus[] = ["SUCCESSFUL", "COMPLETED", "FAILED", "CANCELLED", "EXPIRED", "REFUNDED"];
const SUCCESS_STATES: PaymentStatus[] = ["SUCCESSFUL", "COMPLETED"];

export interface InitiateResult {
  ok: boolean;
  paymentRef: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  instructions?: string;
  error?: string;
}

export interface PaymentRequest {
  userId: string;
  purpose: PaymentPurpose;
  purposeRef?: string;
  amount: number;
  method?: PaymentMethod; // pre-selected; when omitted the customer chooses at /checkout
  customerPhone?: string; // mobile money msisdn when pre-selected
  idempotencyKey?: string;
  meta?: Record<string, unknown>;
}

// ---------------- Phone validation (Zambia) ----------------
export function normalizeZmPhone(input: string): { msisdn: string; network: "AIRTEL_MONEY" | "MTN_MOMO" | "ZAMTEL_KWACHA" } | null {
  const digits = input.replace(/\D/g, "");
  let local: string | null = null;
  if (/^260\d{9}$/.test(digits)) local = digits.slice(3);
  else if (/^0\d{9}$/.test(digits)) local = digits.slice(1);
  else if (/^\d{9}$/.test(digits)) local = digits;
  if (!local || !/^[79][5-7]/.test(local)) return null;
  const prefix = local.slice(0, 2);
  const network = prefix === "95" ? "ZAMTEL_KWACHA" : prefix === "96" ? "MTN_MOMO" : prefix === "97" ? "AIRTEL_MONEY" : prefix === "76" ? "MTN_MOMO" : prefix === "77" ? "AIRTEL_MONEY" : prefix === "75" ? "ZAMTEL_KWACHA" : null;
  if (!network) return null;
  return { msisdn: `260${local}`, network };
}

// ---------------- Event ledger ----------------
async function logEvent(paymentId: string | null, provider: string | null, type: string, message?: string, data?: Record<string, unknown>): Promise<void> {
  await prisma.paymentEvent.create({
    data: { paymentId, provider, type, message: message || null, data: data ? JSON.stringify(data) : null },
  });
}

// ---------------- Provider routing with capability + health ----------------
interface RoutedProvider { code: "FLUTTERWAVE" | "ZYNLEPAY" | "DPO" | "MANUAL"; reason: string }

const OFFLINE_METHODS: PaymentMethod[] = ["BANK_TRANSFER", "MANUAL", "CASH", "OTHER"];

async function resolveProviderChain(method: PaymentMethod, purpose: PaymentPurpose): Promise<RoutedProvider[]> {
  const chain: RoutedProvider[] = [];
  const purposeSettings = await getPurposeSettings(purpose);
  // Offline methods (bank transfer / manual / cash) are always allowed -
  // they are verified by an administrator, not routed to a gateway.
  if (!OFFLINE_METHODS.includes(method) && !purposeSettings.enabledMethods.includes(method)) return chain;
  if (!OFFLINE_METHODS.includes(method)) {
    const routing = await getRouting();
    const route = routing[method] || { primary: "FLUTTERWAVE", secondary: "ZYNLEPAY", tertiary: "DPO" };
    const global = await getGlobalPaymentSettings();
    const candidates: { code: "FLUTTERWAVE" | "ZYNLEPAY" | "DPO"; role: string }[] = [
      { code: route.primary, role: "primary" },
      ...(route.secondary ? [{ code: route.secondary, role: "secondary" }] : []),
      ...(route.tertiary ? [{ code: route.tertiary, role: "tertiary" }] : []),
    ];

    // Validate real capabilities + availability before routing. ONLY live
    // providers with real credentials participate - there is no simulator
    // fallback, so a charge can never be initiated without a real gateway.
    const available: typeof candidates = [];
    for (const c of candidates) {
      const cfg = await prisma.paymentProviderConfig.findUnique({ where: { code: c.code } });
      if (!cfg?.enabled) continue;
      if (!(await isProviderLive(c.code))) continue;
      const adapter = await getAdapter(c.code);
      const methods = adapter ? await adapter.supportedMethods() : [];
      if (!methods.includes(method)) continue;
      if (await isProviderDown(c.code)) continue;
      available.push(c);
    }
    // Health-aware ordering: if the primary has consecutive failures, prefer the secondary.
    const ordered = [...available];
    if (ordered.length === 2) {
      const primaryHealth = await providerHealthSnapshot(ordered[0].code);
      if (primaryHealth.consecutiveFailures >= 3) ordered.reverse();
    }
    for (const c of ordered) chain.push({ code: c.code, reason: `${c.role} for ${methodLabel(method)}` });
    if (!global.autoFailover && chain.length > 0) return [chain[0]];
  }

  // Manual (offline) fallback when no live provider can take the online
  // method: the customer gets real payment instructions and the payment
  // stays AWAITING_VERIFICATION until an administrator confirms the money
  // actually arrived. Nothing is ever auto-approved.
  if (chain.length === 0 && (OFFLINE_METHODS.includes(method) || ((await getEnabledMethods()).includes("MANUAL") && (await getSetting<boolean>("payments.manual_fallback", true))))) {
    chain.push({ code: "MANUAL", reason: "manual verification fallback" });
  }
  return chain;
}

async function providerHealthSnapshot(code: string): Promise<{ consecutiveFailures: number; successRate: number }> {
  const events = await prisma.paymentEvent.findMany({
    where: { provider: code, type: { in: ["STATE_CHANGED", "WEBHOOK_RECEIVED"] }, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { type: true, message: true, data: true },
  });
  let consecutiveFailures = 0;
  let ok = 0, total = 0;
  for (const e of events) {
    const status = (() => {
      try { return (JSON.parse(e.data || "{}") as { to?: string }).to || ""; } catch { return ""; }
    })();
    if (!status) continue;
    if (SUCCESS_STATES.includes(status as PaymentStatus)) { ok++; total++; if (consecutiveFailures === 0) continue; break; }
    if (status === "FAILED") { consecutiveFailures++; total++; } else break;
  }
  return { consecutiveFailures, successRate: total > 0 ? Math.round((ok / total) * 100) : 100 };
}

// ---------------- Initiation ----------------
export async function initiatePayment(req: PaymentRequest): Promise<InitiateResult> {
  // Idempotency: never create duplicate payments for the same intent.
  if (req.idempotencyKey) {
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey: req.idempotencyKey } });
    if (existing) {
      return { ok: true, paymentRef: existing.ref, status: existing.status, checkoutUrl: existing.checkoutUrl || `/checkout/${existing.ref}` };
    }
  }
  // The create below can race with a concurrent same-key request; the unique
  // constraint resolves it — return the winner instead of throwing P2002.
  const idempotentCreate = async (args: Parameters<typeof prisma.payment.create>[0]) => {
    try {
      return await prisma.payment.create(args);
    } catch (e) {
      const err = e as { code?: string };
      if (err.code === "P2002" && req.idempotencyKey) {
        const winner = await prisma.payment.findUnique({ where: { idempotencyKey: req.idempotencyKey } });
        if (winner) throw Object.assign(new Error("IDEMPOTENT_DUPLICATE"), { winner });
      }
      throw e;
    }
  };

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return { ok: false, paymentRef: "", status: "CREATED", error: "Account not found" };

  const purposeSettings = await getPurposeSettings(req.purpose);
  const global = await getGlobalPaymentSettings();

  // Amount + currency validation.
  if (req.amount < purposeSettings.minAmount) return { ok: false, paymentRef: "", status: "CREATED", error: `Minimum amount is ${formatKwacha(purposeSettings.minAmount)}` };
  if (req.amount > purposeSettings.maxAmount) return { ok: false, paymentRef: "", status: "CREATED", error: `Maximum amount is ${formatKwacha(purposeSettings.maxAmount)}` };

  // Unusual activity heuristics (task 37 / admin alerts).
  await checkUnusualActivity(user.id);

  const ref = newRef();
  const expiresAt = new Date(Date.now() + purposeSettings.expiryMinutes * 60_000);

  // Manual methods never touch a provider charge.
  if (req.method === "BANK_TRANSFER" || req.method === "MANUAL" || req.method === "CASH") {
    let payment: Payment;
    try {
      payment = await idempotentCreate({
        data: {
          ref, userId: req.userId, provider: "MANUAL", method: req.method, purpose: req.purpose,
          purposeRef: req.purposeRef, amount: req.amount, currency: global.currency, status: "AWAITING_VERIFICATION",
          meta: JSON.stringify(req.meta || {}), customerName: user.name, customerEmail: user.email,
          expiresAt, idempotencyKey: req.idempotencyKey, attemptCount: 1,
        },
      });
    } catch (e) {
      if ((e as Error).message === "IDEMPOTENT_DUPLICATE") {
        const w = (e as { winner: Payment }).winner;
        return { ok: true, paymentRef: w.ref, status: w.status, checkoutUrl: w.checkoutUrl || `/checkout/${w.ref}` };
      }
      throw e;
    }
    await logEvent(payment.id, "MANUAL", "CREATED", "Manual payment awaiting admin verification", { amount: req.amount });
    const instructions = await getSetting<string>("payments.manual_instructions", "Pay by bank transfer or Mobile Money and enter the transaction reference.");
    return { ok: true, paymentRef: ref, status: "AWAITING_VERIFICATION", instructions };
  }

  let payment: Payment;
  try {
    payment = await idempotentCreate({
      data: {
        ref, userId: req.userId, provider: "MANUAL", method: req.method || "CARD", purpose: req.purpose,
        purposeRef: req.purposeRef, amount: req.amount, currency: global.currency, status: "CREATED",
        meta: JSON.stringify(req.meta || {}), customerName: user.name, customerEmail: user.email,
        expiresAt, idempotencyKey: req.idempotencyKey, attemptCount: 0,
      },
    });
  } catch (e) {
    if ((e as Error).message === "IDEMPOTENT_DUPLICATE") {
      const w = (e as { winner: Payment }).winner;
      return { ok: true, paymentRef: w.ref, status: w.status, checkoutUrl: w.checkoutUrl || `/checkout/${w.ref}` };
    }
    throw e;
  }
  await logEvent(payment.id, null, "CREATED", `Payment created for ${req.purpose}`, { amount: req.amount, method: req.method || "unselected" });

  // If a method was preselected, route + charge immediately; otherwise
  // the customer completes method selection at /checkout/[ref].
  if (req.method) {
    const charged = await routeAndCharge(payment.id, req.method, req.customerPhone);
    if (!charged.ok) return { ok: false, paymentRef: ref, status: (await prisma.payment.findUnique({ where: { id: payment.id } }))?.status || "CREATED", error: charged.error };
  }
  const fresh = await prisma.payment.findUnique({ where: { id: payment.id } });
  return { ok: true, paymentRef: ref, status: fresh?.status || "CREATED", checkoutUrl: fresh?.checkoutUrl || `/checkout/${ref}` };
}

/** Route a payment to the best provider and initiate the charge (with failover). */
export async function routeAndCharge(paymentId: string, method: PaymentMethod, customerPhone?: string): Promise<{ ok: boolean; manual?: boolean; instructions?: string; error?: string }> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { user: true } });
  if (!payment) return { ok: false, error: "Payment not found" };
  // FAILED / CANCELLED / EXPIRED payments may be re-initiated with another
  // method (the customer explicitly chooses it from the checkout page);
  // completed and refunded transactions are final.
  if (SUCCESS_STATES.includes(payment.status) || ["REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status)) {
    return { ok: false, error: "Payment already finalised" };
  }

  const chain = await resolveProviderChain(method, payment.purpose);
  if (chain.length === 0) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: `No active payment provider supports ${methodLabel(method)}` } });
    await logEvent(payment.id, null, "ERROR", `No provider available for ${method}`);
    await emitPaymentFailed(payment, `No active payment provider supports ${methodLabel(method)}`);
    return { ok: false, error: "This payment method is currently unavailable. Please choose another." };
  }
  await logEvent(payment.id, chain[0].code, "ROUTED", chain.map((c) => `${c.code} (${c.reason})`).join(" -> "));

  for (const [i, hop] of chain.entries()) {
    // Never initiate a second charge while the first is uncertain.
    const current = await prisma.payment.findUnique({ where: { id: payment.id } });
    if (!current) return { ok: false, error: "Payment not found" };
    if (current.status === "PENDING" || current.status === "PROCESSING") {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "RECONCILIATION_REQUIRED" } });
      await logEvent(payment.id, hop.code, "ERROR", "Charge stopped: previous transaction status uncertain (never double-charge)");
      await emitAdminAlert("unusual_payment_activity", {
        pattern: "Uncertain transaction status during failover",
        detail: `Payment ${payment.ref} was left PENDING/PROCESSING; no second charge was initiated.`,
        event_time: new Date().toLocaleString("en-ZM"),
      }, `uncertain:${payment.id}`);
      return { ok: false, error: "Your payment is being processed. We will confirm its status shortly." };
    }
    if (current.status === "AWAITING_CUSTOMER_ACTION" || SUCCESS_STATES.includes(current.status)) {
      // A hosted session is already open or the payment completed - do not re-charge.
      return { ok: false, error: "A payment session is already open for this order. Complete or cancel it first." };
    }
    // Chargeable states: CREATED (first attempt), INITIATED (re-route), FAILED (safe retry).

    if (hop.code === "MANUAL") {
      // No live provider is configured for this online method: convert to
      // the real offline flow - instructions are shown and the payment
      // waits for administrator verification. Never auto-confirmed.
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          provider: "MANUAL",
          method,
          status: "AWAITING_VERIFICATION",
          attemptCount: (current.attemptCount || 0) + 1,
          verificationNote: "No online provider configured - customer shown manual payment instructions",
        },
      });
      await logEvent(payment.id, "MANUAL", "ROUTED", "No live provider available; payment moved to manual verification flow", { method });
      return { ok: true, manual: true, instructions: await getSetting<string>("payments.manual_instructions", "Pay by bank transfer or Mobile Money and enter the transaction reference.") };
    }

    const adapter = await getAdapter(hop.code);
    if (!adapter) {
      // The provider lost its live configuration between routing and charge.
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", provider: hop.code as never, failureReason: "Payment provider is not configured for live payments", attemptCount: (current.attemptCount || 0) + 1 } });
      await logEvent(payment.id, hop.code, "ERROR", "Provider is not live-configured; charge aborted (no simulator exists)");
      continue;
    }
    const charge = await adapter.charge({
      txRef: payment.ref,
      amount: payment.amount,
      currency: payment.currency,
      method,
      customerName: payment.customerName || payment.user.name,
      customerEmail: payment.customerEmail || payment.user.email,
      customerPhone,
      description: describePurpose(payment),
      webhookUrl: `${SITE_URL}/api/webhooks/${hop.code.toLowerCase()}`,
      returnUrl: `${SITE_URL}/checkout/${payment.ref}/return`,
    });

    if (charge.ok) {
      const status = charge.status;
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          provider: hop.code as never,
          method,
          status,
          providerRef: charge.providerRef || null,
          providerResponseRef: charge.providerResponseRef || null,
          checkoutUrl: charge.checkoutUrl || null,
          attemptCount: (current.attemptCount || 0) + 1,
          failoverNote: i > 0 ? `Failed over to ${hop.code}: ${chain.slice(0, i).map((c) => c.code).join(",")} unavailable` : null,
          failureReason: null,
        },
      });
      await logEvent(payment.id, hop.code, i > 0 ? "FAILOVER" : "INITIATED", `Charge initiated via ${hop.code} (${charge.kind})`, { kind: charge.kind, providerRef: charge.providerRef });
      return { ok: true };
    }

    // Provider initiation failed: record, then try the next hop (failover).
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        provider: hop.code as never,
        failureReason: charge.error || "Provider initiation failed",
        attemptCount: (current.attemptCount || 0) + 1,
      },
    });
    await logEvent(payment.id, hop.code, "ERROR", `Charge failed via ${hop.code}: ${charge.error}`);
    await markProviderError(hop.code, charge.error || "charge failed");
  }

  const final = await prisma.payment.findUnique({ where: { id: payment.id } });
  emitPaymentFailed(final as Payment, final?.failureReason || "All payment providers failed").catch(() => {});
  await maybeAlertRepeatedFailures();
  return { ok: false, error: final?.failureReason || "Payment could not be initiated. Please try another method." };
}

function describePurpose(p: Payment): string {
  const map: Record<string, string> = {
    SUBSCRIPTION: "Subscription plan",
    PROMOTION: "Listing promotion",
    LEAD_CREDITS: "Lead credits",
    BOOKING: "Service booking",
    BOOKING_COMMISSION: "Booking commission",
    ADVERTISING: "Advertising campaign",
    VERIFICATION: "Business verification",
    STOREFRONT: "Premium storefront",
    LISTING_FEE: "Listing fee",
    OTHER: "Marketplace payment",
  };
  return map[p.purpose] || "Marketplace payment";
}

// ---------------- State machine ----------------
export async function transitionPayment(paymentId: string, to: PaymentStatus, actor: string, data?: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { ok: false, error: "Payment not found" };
  const from = payment.status;

  if (from === to) return { ok: true };
  // Immutability of terminal history (task 35E): never overwrite.
  if (TERMINAL_STATES.includes(from)) {
    const refundish = (from === "SUCCESSFUL" || from === "COMPLETED") && (to === "REFUND_PENDING" || to === "PARTIALLY_REFUNDED" || to === "REFUNDED");
    if (!refundish) {
      await logEvent(payment.id, payment.provider, "ERROR", `Rejected illegal transition ${from} -> ${to} by ${actor}`);
      return { ok: false, error: `Transaction is finalised (${from}); state cannot change to ${to}` };
    }
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: to,
      failureReason: to === "FAILED" ? (data?.reason as string) || payment.failureReason : payment.failureReason,
      verifiedAt: SUCCESS_STATES.includes(to) ? payment.verifiedAt || new Date() : payment.verifiedAt,
    },
  });
  await logEvent(payment.id, payment.provider, "STATE_CHANGED", `${from} -> ${to} (${actor})`, { from, to, ...(data || {}) });

  if (SUCCESS_STATES.includes(to) && from !== "COMPLETED" && from !== "SUCCESSFUL") {
    await onPaymentSuccessful(payment.id, actor);
  }
  if (to === "FAILED") {
    emitPaymentFailed(payment, (data?.reason as string) || "Payment failed").catch(() => {});
    await maybeAlertRepeatedFailures();
  }
  return { ok: true };
}

/** The single funnel that activates paid services + issues receipts. */
async function onPaymentSuccessful(paymentId: string, actor: string): Promise<void> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return;

  // Receipt (customer-facing records describe the payment METHOD, never the gateway).
  let receiptNumber = payment.receiptNumber;
  if (!receiptNumber) {
    receiptNumber = newReceiptNumber();
    await prisma.payment.update({ where: { id: payment.id }, data: { receiptNumber, receiptIssuedAt: new Date() } });
  }
  // Provider config stats.
  if (payment.provider !== "MANUAL") {
    await prisma.paymentProviderConfig.updateMany({ where: { code: payment.provider }, data: { lastSuccessfulPaymentAt: new Date(), connectionStatus: "CONNECTED" } });
  }
  // Ledger.
  await logEvent(payment.id, payment.provider, "VERIFIED", `Payment verified server-side via ${actor}; receipt ${receiptNumber} issued`, { amount: payment.amount, method: payment.method });

  // Fulfilment (subscription/promo/leads/booking/ads) - provider-agnostic.
  const { fulfilPayment, leadBalance } = await import("@/lib/fulfil");
  await fulfilPayment(payment).catch(async (e) => {
    await logEvent(payment.id, payment.provider, "ERROR", `Fulfilment error: ${String(e).slice(0, 300)}`);
  });

  // Invoice marked paid.
  await prisma.invoice.updateMany({ where: { userId: payment.userId, status: "UNPAID", amount: payment.amount }, data: { status: "PAID" } }).catch(() => {});

  // Emails: receipt + purpose-specific confirmations (never gateway labels).
  const { emitSubscriptionActivated, emitFeaturedActivated, emitLeadCreditsPurchased, emitBookingEvent } = await import("@/lib/email/events");
  const meta = safeJson(payment.meta);
  const orderReference = (meta.bookingId as string) || (meta.productId as string) || (meta.campaignId as string) || (meta.verificationId as string) || (meta.sellerId as string) || payment.purposeRef || "-";
  await emitPaymentReceipt(payment, describePurpose(payment), orderReference).catch(() => {});

  if (payment.purpose === "SUBSCRIPTION" && meta.planId) {
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: meta.planId as string } });
    const sub = await prisma.subscription.findFirst({ where: { userId: payment.userId, planId: meta.planId as string, status: "ACTIVE" }, orderBy: { currentPeriodEnd: "desc" } });
    const renewed = !!(await prisma.payment.count({ where: { userId: payment.userId, purpose: "SUBSCRIPTION", status: { in: ["SUCCESSFUL", "COMPLETED"] }, createdAt: { lt: payment.createdAt } } }));
    if (plan && sub) await emitSubscriptionActivated(payment.userId, plan.name, sub.currentPeriodEnd, renewed, payment).catch(() => {});
  }
  if (payment.purpose === "PROMOTION" && meta.productId) {
    const promo = meta.promoCode ? await prisma.promotionProduct.findUnique({ where: { code: meta.promoCode as string } }) : null;
    const product = await prisma.product.findUnique({ where: { id: meta.productId as string } });
    const promoRow = await prisma.listingPromotion.findFirst({ where: { paymentId: payment.id }, orderBy: { endsAt: "desc" } });
    if (promo && product && promoRow) {
      await emitFeaturedActivated(payment.userId, promo.name, product.title, promo.durationDays, promoRow.endsAt, `${SITE_URL}/listing/${product.slug}`).catch(() => {});
    }
  }
  if (payment.purpose === "LEAD_CREDITS") {
    const credits = (meta.credits as number) || 0;
    if (credits > 0) await emitLeadCreditsPurchased(payment.userId, credits, payment, await leadBalance(payment.userId)).catch(() => {});
  }
  if (payment.purpose === "BOOKING" && meta.bookingId) {
    await emitBookingEvent(meta.bookingId as string, "ACCEPTED").catch(() => {});
  }
  void actor;
}

// ---------------- Server-side verification ----------------
export async function verifyPaymentServerSide(paymentId: string, actor = "manual-verify"): Promise<{ ok: boolean; status?: string; error?: string }> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { ok: false, error: "Payment not found" };
  if (payment.provider === "MANUAL") {
    // Manual payments are verified by an administrator, not a provider API.
    return { ok: false, error: "Manual payments require admin verification" };
  }
  const adapter = await getAdapter(payment.provider);
  if (!adapter) {
    // Provider not live-configured (e.g. keys removed): cannot verify right now.
    // Stay pending rather than fabricating a result - admin/reconciliation handles it.
    await logEvent(payment.id, payment.provider, "ERROR", "Server-side verify skipped: provider is not live-configured");
    return { ok: false, status: "PENDING", error: "Payment provider is not configured for live verification" };
  }
  const result = await adapter.verify({ providerRef: payment.providerRef, txRef: payment.ref, expectedAmount: payment.amount });
  await logEvent(payment.id, payment.provider, "VERIFIED", `Server-side verify: ${result.status}`, { providerStatus: result.status, error: result.error, fee: result.fee });
  if (result.fee != null) {
    await prisma.payment.update({ where: { id: payment.id }, data: { providerFee: result.fee } }).catch(() => {});
  }
  if (result.status === "SUCCESSFUL") {
    await transitionPayment(payment.id, "SUCCESSFUL", `provider-verify:${payment.provider}`, { providerRef: result.providerRef });
    return { ok: true, status: "SUCCESSFUL" };
  }
  if (result.status === "FAILED") {
    await transitionPayment(payment.id, "FAILED", `provider-verify:${payment.provider}`, { reason: result.error || "Provider reported failure" });
    return { ok: true, status: "FAILED" };
  }
  return { ok: false, status: "PENDING", error: result.error };
}

// ---------------- Webhook processor ----------------
export async function processProviderWebhook(providerCode: string, rawBody: string, signature: string | null, eventType?: string): Promise<{ ok: boolean; status: number; error?: string; duplicate?: boolean }> {
  const adapter = await getAdapter(providerCode);
  if (!adapter) {
    // No live-configured adapter for this provider: nothing to verify against.
    return { ok: false, status: 400, error: "Payment provider is not active" };
  }
  const signatureValid = await adapter.verifyWebhookSignature(rawBody, signature);
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    /* logged below */
  }
  const data = (payload.data || {}) as Record<string, unknown>;
  const eventId = (payload.event_id as string) || (payload.id as string) || crypto.randomUUID();
  const providerEventType = eventType || (payload.event as string) || "unknown";

  await prisma.webhookLog.create({
    data: {
      provider: providerCode,
      signatureValid,
      eventType: providerEventType,
      eventId,
      payload: rawBody.slice(0, 8000),
      processed: false,
    },
  });
  await prisma.paymentProviderConfig.update({ where: { code: providerCode }, data: { lastWebhookAt: new Date() } }).catch(() => {});

  if (!signatureValid) {
    await emitAdminAlert("payment_webhook_failure", {
      provider: providerCode,
      event_type: providerEventType,
      error: "Invalid webhook signature - possible spoofing attempt",
    }, `webhook-sig:${providerCode}:${Math.floor(Date.now() / 3_600_000)}`);
    return { ok: false, status: 401, error: "Invalid signature" };
  }

  // Idempotency: the same provider event is processed once (webhook retries are normal).
  const prior = await prisma.webhookLog.findFirst({
    where: { provider: providerCode, eventId, processed: true },
    orderBy: { createdAt: "desc" },
  });
  if (prior) {
    await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId, processed: false }, data: { processed: true, error: "Duplicate event (already processed)" } });
    const dupPayment = await findPaymentByRefs(data);
    if (dupPayment) await logEvent(dupPayment.id, providerCode, "WEBHOOK_DUPLICATE", `Duplicate webhook ${eventId} ignored`);
    return { ok: true, status: 200, duplicate: true };
  }

  const payment = await findPaymentByRefs(data);
  if (!payment) {
    await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId }, data: { error: "No matching payment" } });
    return { ok: true, status: 200, error: "No matching payment (logged)" };
  }

  const providerStatus = String(data.status || "").toLowerCase();
  const amountOk = data.amount == null || Math.abs(Number(data.amount) - payment.amount) < 0.01;
  const currencyOk = !data.currency || String(data.currency).toUpperCase() === payment.currency.toUpperCase();
  await logEvent(payment.id, providerCode, "WEBHOOK_RECEIVED", `Webhook ${providerEventType} (${providerStatus})`, { amountOk, currencyOk, eventId });

  if (!amountOk || !currencyOk) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "RECONCILIATION_REQUIRED" } });
    await emitAdminAlert("unusual_payment_activity", {
      pattern: "Webhook amount/currency mismatch",
      detail: `Payment ${payment.ref}: webhook reported ${data.amount} ${data.currency} vs internal ${payment.amount} ${payment.currency}`,
      event_time: new Date().toLocaleString("en-ZM"),
    }, `mismatch:${payment.id}:${eventId}`);
    await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId }, data: { processed: true, error: "Amount/currency mismatch" } });
    return { ok: true, status: 200 };
  }

  let target: PaymentStatus | null = null;
  let reason: string | undefined;
  if (["successful", "success", "completed"].includes(providerStatus)) target = "SUCCESSFUL";
  else if (["failed", "declined", "error"].includes(providerStatus)) { target = "FAILED"; reason = `Provider reported ${providerStatus}`; }
  else if (["cancelled", "canceled"].includes(providerStatus)) target = "CANCELLED";
  else if (["refunded"].includes(providerStatus)) target = "REFUNDED";
  else if (["pending", "new", "processing", "awaiting"].includes(providerStatus)) target = "PENDING";

  if (target === "SUCCESSFUL") {
    // Trust the webhook but double-verify server-side where possible.
    const adapterVerify = await adapter.verify({ providerRef: payment.providerRef || (data.provider_ref as string), txRef: payment.ref, expectedAmount: payment.amount });
    if (adapterVerify.status === "FAILED") {
      // Webhook claims success but the provider API reports failure — never
      // activate; flag for finance reconciliation (spec Part 12.4).
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "RECONCILIATION_REQUIRED" } });
      await logEvent(payment.id, providerCode, "ERROR", `Webhook says successful but API verify reports ${adapterVerify.status}; flagged RECONCILIATION_REQUIRED`);
      await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId }, data: { processed: true, error: "Verify contradiction - flagged for reconciliation" } });
      return { ok: true, status: 200 };
    }
    if (adapterVerify.status === "PENDING") {
      // Provider API disagrees/unknown: do not activate; flag for reconciliation.
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "RECONCILIATION_REQUIRED" } });
      await logEvent(payment.id, providerCode, "ERROR", "Webhook says successful but API verify could not confirm; flagged RECONCILIATION_REQUIRED");
      await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId }, data: { processed: true, error: "Flagged for reconciliation" } });
      return { ok: true, status: 200 };
    }
    await transitionPayment(payment.id, "SUCCESSFUL", `webhook:${providerCode}`, { providerRef: data.provider_ref, eventId });
  } else if (target) {
    await transitionPayment(payment.id, target, `webhook:${providerCode}`, { reason, eventId });
  }

  await prisma.webhookLog.updateMany({ where: { provider: providerCode, eventId }, data: { processed: true } });
  return { ok: true, status: 200 };
}

async function findPaymentByRefs(data: Record<string, unknown>): Promise<Payment | null> {
  const providerRef = (data.provider_ref || data.id || data.transaction_id || null) as string | null;
  const txRef = (data.tx_ref || data.reference || null) as string | null;
  if (providerRef) {
    const p = await prisma.payment.findFirst({ where: { providerRef, provider: { not: "MANUAL" } }, orderBy: { createdAt: "desc" } });
    if (p) return p;
  }
  if (txRef) return prisma.payment.findUnique({ where: { ref: txRef } });
  return null;
}

// ---------------- Refunds ----------------
export async function initiateRefund(paymentId: string, amount: number, adminId: string | undefined, reason?: string): Promise<{ ok: boolean; error?: string }> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { ok: false, error: "Payment not found" };
  if (!SUCCESS_STATES.includes(payment.status)) return { ok: false, error: "Only successful payments can be refunded" };
  const remaining = payment.amount - payment.refundAmount;
  if (amount <= 0 || amount > remaining) return { ok: false, error: `Refund amount must be between 0 and ${formatKwacha(remaining)}` };

  const refund = await prisma.refund.create({ data: { paymentId, amount, reason, status: "PENDING", decidedById: adminId } });
  await transitionPayment(paymentId, "REFUND_PENDING", adminId ? `admin:${adminId}` : "finance", { amount, reason });
  await emitAdminAlert("refund_request", { payment_reference: payment.ref, amount: formatKwacha(amount), currency: payment.currency, reason: reason || "-" }, `refund:${payment.id}:${Date.now()}`);

  const { emitRefund } = await import("@/lib/email/events");
  await emitRefund(payment.userId, payment.ref, amount, reason || "Refund", false).catch(() => {});

  if (payment.provider === "MANUAL") {
    await completeRefundRow(payment, refund.id, amount, "manual-refund", adminId);
    return { ok: true };
  }
  const adapter = await getAdapter(payment.provider);
  if (!adapter) return { ok: false, error: "Payment provider is not configured for live refunds" };
  const result = await adapter.refund({ providerRef: payment.providerRef || payment.ref, amount });
  await logEvent(paymentId, payment.provider, "REFUND_REQUESTED", `Refund ${formatKwacha(amount)} via ${payment.provider}`, { ok: result.ok, error: result.error });
  if (!result.ok) {
    // Leave the Refund row PENDING so a retry remains possible (admin UI).
    await prisma.refund.update({ where: { id: refund.id }, data: { status: "PENDING" } });
    return { ok: false, error: result.error || "Provider refund failed - the refund can be retried" };
  }
  await completeRefundRow(payment, refund.id, amount, result.providerRef, adminId);
  return { ok: true };
}

/** Retry a previously failed/abandoned refund (admin action). */
export async function retryRefund(refundId: string, adminId: string): Promise<{ ok: boolean; error?: string }> {
  const refund = await prisma.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
  if (!refund) return { ok: false, error: "Refund not found" };
  if (refund.status === "COMPLETED") return { ok: false, error: "Refund already completed" };
  const payment = refund.payment;
  if (!SUCCESS_STATES.includes(payment.status) && payment.status !== "REFUND_PENDING") {
    return { ok: false, error: `Payment is ${payment.status}; refund cannot proceed` };
  }
  if (payment.provider === "MANUAL") {
    await completeRefundRow(payment, refund.id, refund.amount, "manual-refund", adminId);
    return { ok: true };
  }
  const adapter = await getAdapter(payment.provider);
  if (!adapter) return { ok: false, error: "Payment provider is not configured for live refunds" };
  const result = await adapter.refund({ providerRef: payment.providerRef || payment.ref, amount: refund.amount });
  await logEvent(payment.id, payment.provider, "REFUND_REQUESTED", `Refund retry ${formatKwacha(refund.amount)} via ${payment.provider}`, { ok: result.ok, error: result.error });
  if (!result.ok) return { ok: false, error: result.error || "Provider refund failed again" };
  await completeRefundRow(payment, refund.id, refund.amount, result.providerRef, adminId);
  return { ok: true };
}

async function completeRefundRow(payment: Payment, refundId: string, amount: number, providerRef: string | undefined, adminId: string | undefined): Promise<void> {
  const newRefunded = payment.refundAmount + amount;
  const fully = newRefunded >= payment.amount - 0.01;
  await prisma.refund.update({ where: { id: refundId }, data: { status: "COMPLETED", providerRef, completedAt: new Date() } });
  await prisma.payment.update({ where: { id: payment.id }, data: { refundAmount: newRefunded, refundedAt: new Date() } });
  await transitionPayment(payment.id, fully ? "REFUNDED" : "PARTIALLY_REFUNDED", "refund-complete", { amount });
  const { emitRefund } = await import("@/lib/email/events");
  await emitRefund(payment.userId, payment.ref, amount, "Refund completed", true, new Date()).catch(() => {});
  void adminId;
}

// ---------------- Reconciliation (task 35K) ----------------
export async function runReconciliation(): Promise<{ issues: number }> {
  const providers = await prisma.paymentProviderConfig.findMany({ where: { enabled: true, mode: { in: ["test", "live"] } } });
  let created = 0;
  const runTime = new Date();

  for (const cfg of providers) {
    const records = await prisma.paymentEvent.findMany({
      where: { provider: cfg.code, type: "PROVIDER_RECORD", createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      orderBy: { createdAt: "desc" },
      take: 300,
    });
    const parsed = records.map((r) => ({ event: r, data: safeJson(r.data) as Record<string, unknown> }));

    for (const { event, data } of parsed) {
      const status = String(data.status || "");
      const txRef = String(data.txRef || "");
      if (!txRef) continue;
      const payment = await prisma.payment.findUnique({ where: { ref: txRef } });

      if (status === "SUCCESSFUL" && (!payment || !SUCCESS_STATES.includes(payment.status))) {
        created += await flagIssue(cfg.code, "PROVIDER_SUCCESS_NOT_INTERNAL", txRef, `Provider reports success for ${txRef} but the platform has not confirmed it.`);
        continue;
      }
      if (status === "REFUNDED" && payment && payment.refundAmount <= 0) {
        created += await flagIssue(cfg.code, "UNMATCHED_REFUND", txRef, `Provider reports refund for ${txRef} with no matching refund record.`);
        continue;
      }
      if (payment && data.amount != null && Math.abs(Number(data.amount) - payment.amount) > 0.01) {
        created += await flagIssue(cfg.code, "AMOUNT_MISMATCH", txRef, `Provider amount ${data.amount} vs internal ${payment.amount} for ${txRef}.`);
      }
    }

    // Internal success without provider confirmation. Verify against the
    // provider API instead of flagging every live payment as a false positive.
    const internalSuccess = await prisma.payment.findMany({
      where: { provider: cfg.code as never, status: { in: ["SUCCESSFUL", "COMPLETED"] }, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      take: 300,
    });
    const liveMode = cfg.mode === "live";
    for (const p of internalSuccess) {
      const hasRecord = parsed.some(({ data }) => data.txRef === p.ref && ["SUCCESSFUL", "PENDING"].includes(String(data.status)));
      if (hasRecord) continue;
      if (liveMode) {
        try {
          const adapter = await getAdapter(cfg.code);
          if (!adapter) continue; // provider no longer live-configured
          const verify = await adapter.verify({ providerRef: p.providerRef, txRef: p.ref, expectedAmount: p.amount });
          if (verify.status === "SUCCESSFUL") continue; // provider confirms — no issue
          if (verify.status === "PENDING" || verify.error) continue; // provider API unavailable/unclear; do not fabricate an issue
        } catch {
          continue; // verification transport error — handled by provider health checks
        }
      }
      created += await flagIssue(cfg.code, "INTERNAL_SUCCESS_NOT_PROVIDER", p.ref, `Platform marked ${p.ref} successful but ${cfg.code} has no matching record.`);
    }

    // Duplicate provider references.
    const byRef = new Map<string, string[]>();
    for (const { data } of parsed) {
      const ref = String(data.providerRef || "");
      if (!ref) continue;
      byRef.set(ref, [...(byRef.get(ref) || []), String(data.txRef || "")]);
    }
    for (const [ref, txs] of byRef) {
      const unique = [...new Set(txs.filter(Boolean))];
      if (unique.length > 1) created += await flagIssue(cfg.code, "DUPLICATE_REFERENCE", unique[0], `Provider reference ${ref} used by ${unique.length} payments: ${unique.join(", ")}`);
    }
  }

  if (created > 0) {
    const providersAffected = [...new Set((await prisma.reconciliationIssue.findMany({ where: { status: "OPEN" }, select: { provider: true } })).map((i) => i.provider))].join(", ");
    await emitAdminAlert("reconciliation_mismatch", {
      issue_count: String(created),
      providers: providersAffected || "-",
      run_time: runTime.toLocaleString("en-ZM"),
    }, `reconciliation:${runTime.toISOString().slice(0, 16)}`);
  }
  return { issues: created };
}

async function flagIssue(provider: string, type: string, paymentRef: string, detail: string): Promise<number> {
  const open = await prisma.reconciliationIssue.findFirst({ where: { provider, type, paymentRef, status: "OPEN" } });
  if (open) return 0;
  await prisma.reconciliationIssue.create({ data: { provider, type, paymentRef, detail } });
  return 1;
}

// ---------------- Provider health (task 35J) ----------------
export async function checkProviderHealth(): Promise<void> {
  const providers = await prisma.paymentProviderConfig.findMany({ where: { enabled: true } });
  const activeCount = await prisma.payment.count({ where: { status: { in: ["PENDING", "PROCESSING", "AWAITING_CUSTOMER_ACTION"] }, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });

  for (const cfg of providers) {
    const down = await isProviderDown(cfg.code);
    const health = await providerHealthSnapshot(cfg.code);
    const webhookAgeMin = cfg.lastWebhookAt ? (Date.now() - cfg.lastWebhookAt.getTime()) / 60_000 : null;
    const available = !down;

    await prisma.paymentProviderConfig.update({
      where: { code: cfg.code },
      data: {
        connectionStatus: down ? "ERROR" : (await isProviderLive(cfg.code)) ? "CONNECTED" : cfg.enabled ? "TEST_MODE" : "DISABLED",
        lastError: down ? "Marked unavailable (health drill/incident)" : null,
        lastErrorAt: down ? new Date() : cfg.lastErrorAt,
      },
    }).catch(() => {});
    await logEvent(null, cfg.code, "HEALTH", `available=${available} successRate=${health.successRate}% webhookAge=${webhookAgeMin?.toFixed(1) ?? "n/a"}min activeTx=${activeCount}`, { available, successRate: health.successRate, webhookAgeMin, activeCount, consecutiveFailures: health.consecutiveFailures });

    if (down) {
      await emitAdminAlert("provider_down", { provider: cfg.code, detail: "Provider marked unavailable by administrator (or drill).", detected_at: new Date().toLocaleString("en-ZM") }, `provider-down:${cfg.code}:${Math.floor(Date.now() / 3_600_000)}`);
      continue;
    }
    // Webhook silence while transactions are awaiting confirmation.
    if (activeCount > 0 && webhookAgeMin != null && webhookAgeMin > 30) {
      await emitAdminAlert("payment_webhook_failure", {
        provider: cfg.code,
        event_type: "silence",
        error: `No webhooks received for ${Math.round(webhookAgeMin)} minutes while ${activeCount} transaction(s) are in flight.`,
      }, `webhook-silence:${cfg.code}:${Math.floor(Date.now() / 3_600_000)}`);
    }
    // Rising failure rate.
    if (health.consecutiveFailures >= 5) {
      await emitAdminAlert("repeated_payment_failures", {
        provider: cfg.code,
        failure_count: String(health.consecutiveFailures),
        success_rate: `${health.successRate}%`,
        common_reason: "Provider errors (see payment events)",
      }, `repeated-fail:${cfg.code}:${Math.floor(Date.now() / 3_600_000)}`);
    }
  }
}

async function markProviderError(code: string, error: string): Promise<void> {
  await prisma.paymentProviderConfig.update({ where: { code }, data: { lastError: error.slice(0, 300), lastErrorAt: new Date() } }).catch(() => {});
}

async function maybeAlertRepeatedFailures(): Promise<void> {
  const since = new Date(Date.now() - 3_600_000);
  const failed = await prisma.payment.count({ where: { status: "FAILED", updatedAt: { gte: since } } });
  const success = await prisma.payment.count({ where: { status: { in: ["SUCCESSFUL", "COMPLETED"] }, createdAt: { gte: since } } });
  if (failed >= 5 && success < failed) {
    const byProvider = await prisma.payment.groupBy({ by: ["provider"], where: { status: "FAILED", updatedAt: { gte: since } }, _count: true });
    const worst = byProvider.sort((a, b) => b._count - a._count)[0];
    const reasons = await prisma.payment.findMany({ where: { status: "FAILED", updatedAt: { gte: since } }, select: { failureReason: true }, take: 10 });
    const common = reasons.map((r) => r.failureReason).filter(Boolean).sort()[0] || "unspecified";
    await emitAdminAlert("repeated_payment_failures", {
      provider: worst?.provider || "-",
      failure_count: String(failed),
      success_rate: `${Math.round((success / Math.max(1, success + failed)) * 100)}%`,
      common_reason: String(common).slice(0, 120),
    }, `repeated:${Math.floor(Date.now() / 3_600_000)}`);
  }
}

async function checkUnusualActivity(userId: string): Promise<void> {
  const since = new Date(Date.now() - 3_600_000);
  const recent = await prisma.payment.count({ where: { userId, createdAt: { gte: since } } });
  const failedRecent = await prisma.payment.count({ where: { userId, status: "FAILED", updatedAt: { gte: since } } });
  if (recent >= 8) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    await emitSuspiciousActivity("rapid_fire_payments", `${recent} payments initiated in the last hour`, user ? `${user.name} (${user.email})` : userId);
  }
  if (failedRecent >= 5) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    await emitSuspiciousActivity("repeated_failures", `${failedRecent} failed payment attempts in the last hour`, user ? `${user.name} (${user.email})` : userId);
  }
}

function safeJson(s: string | null | undefined): Record<string, unknown> {
  if (!s) return {};
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

// Legacy helpers used elsewhere in the app.
export async function completePayment(paymentId: string, verifiedById?: string, providerRef?: string): Promise<void> {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || SUCCESS_STATES.includes(payment.status) || payment.status === "REFUNDED") return;
  if (providerRef && !payment.providerRef) {
    await prisma.payment.update({ where: { id: paymentId }, data: { providerRef } });
  }
  await transitionPayment(paymentId, "SUCCESSFUL", verifiedById ? `admin:${verifiedById}` : "admin", { reason: "Verified by administrator" });
}

export async function failPayment(paymentId: string, note?: string): Promise<void> {
  await transitionPayment(paymentId, "FAILED", "admin", { reason: note });
}

// Re-export for checkout components.
export { methodLabel };
