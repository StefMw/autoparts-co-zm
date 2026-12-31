// Event emission helpers - the ONLY surface application code uses to
// send email. Keeps call sites tiny and the mapping from platform
// events to templates centralised. Every send is idempotent via
// dedupeKey, so emitting twice for the same event is safe.
import "server-only";
import { prisma } from "@/lib/db";
import { sendTemplatedEmail, sendAdminAlert } from "./send";
import { siteUrl } from "./providers";
import { formatKwacha } from "@/lib/money";
import type { Payment } from "@prisma/client";

const U = siteUrl();

// ---------- Account ----------
export async function emitUserRegistered(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const { getOrCreatePrefs } = await import("./prefs");
  const prefs = await getOrCreatePrefs(user.id);
  await sendTemplatedEmail({ templateKey: "account.welcome", to: user.email, userId: user.id, dedupeKey: `welcome:${user.id}`, vars: { customer_name: user.name } });
  if (!user.emailVerified) {
    const code = user.verificationCode || "";
    await sendTemplatedEmail({
      templateKey: "account.verify_email",
      to: user.email,
      userId: user.id,
      dedupeKey: `verify:${user.id}:${code}`,
      vars: {
        customer_name: user.name,
        verification_code: code,
        verification_url: `${U}/verify?email=${encodeURIComponent(user.email)}&code=${encodeURIComponent(code)}`,
        expiry_date: user.verificationExpiresAt?.toLocaleString("en-ZM") || "",
      },
    });
  }
  if (user.role !== "BUYER") {
    await sendTemplatedEmail({ templateKey: "seller.registered", to: user.email, userId: user.id, dedupeKey: `seller-registered:${user.id}`, vars: { customer_name: user.name } });
  }
}

export async function emitOtpEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.verificationCode) return;
  await sendTemplatedEmail({
    templateKey: "account.otp",
    to: user.email,
    userId: user.id,
    dedupeKey: `otp:${user.id}:${user.verificationCode}`,
    vars: { otp_code: user.verificationCode, expiry_date: user.verificationExpiresAt?.toLocaleString("en-ZM") || "" },
  });
}

export async function emitPasswordResetRequested(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.resetToken) return;
  await sendTemplatedEmail({
    templateKey: "account.password_reset",
    to: user.email,
    userId: user.id,
    dedupeKey: `pwreset:${user.id}:${user.resetToken}`,
    vars: {
      customer_name: user.name,
      reset_code: user.resetToken,
      reset_url: `${U}/reset-password?token=${encodeURIComponent(user.resetToken)}&email=${encodeURIComponent(user.email)}`,
      expiry_date: user.resetExpiresAt?.toLocaleString("en-ZM") || "",
    },
  });
}

export async function emitPasswordChanged(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: "account.password_changed",
    to: user.email,
    userId: user.id,
    dedupeKey: `pwchanged:${user.id}:${new Date().toISOString().slice(0, 10)}`,
    vars: { customer_name: user.name, changed_at: new Date().toLocaleString("en-ZM") },
  });
}

export async function emitLoginNotification(userId: string, suspicious: boolean, device: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: suspicious ? "account.suspicious_login" : "account.new_login",
    to: user.email,
    userId: user.id,
    dedupeKey: `login:${user.id}:${new Date().toISOString().slice(0, 10)}`,
    vars: { customer_name: user.name, device, login_at: new Date().toLocaleString("en-ZM") },
  });
}

export async function emitEmailChanged(userId: string, newEmail: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "account.email_changed", to: newEmail, userId, dedupeKey: `email-changed:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, new_email: newEmail, changed_at: new Date().toLocaleString("en-ZM") } });
}

export async function emitPhoneChanged(userId: string, newPhone: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "account.phone_changed", to: user.email, userId, dedupeKey: `phone-changed:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, new_phone: newPhone, changed_at: new Date().toLocaleString("en-ZM") } });
}

export type AccountStatusEvent = "ACTIVATED" | "SUSPENDED" | "REINSTATED" | "DELETED";
export async function emitAccountStatus(userId: string, event: AccountStatusEvent, detail: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const templateKey =
    event === "ACTIVATED" ? "account.activated"
    : event === "SUSPENDED" ? "account.suspended"
    : event === "REINSTATED" ? "account.reinstated"
    : "account.deletion";
  const vars = event === "SUSPENDED" ? { customer_name: user.name, reason: detail } : event === "REINSTATED" ? { customer_name: user.name, notes: detail } : { customer_name: user.name, deleted_at: new Date().toLocaleString("en-ZM") };
  await sendTemplatedEmail({ templateKey, to: user.email, userId, dedupeKey: `acct-${event.toLowerCase()}:${userId}:${new Date().toISOString().slice(0, 10)}`, vars });
}

// ---------- Listings / seller ----------
export async function emitListingSubmitted(productId: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } }, category: true } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  await sendTemplatedEmail({ templateKey: "seller.listing_submitted", to: owner.email, userId: owner.id, dedupeKey: `listing-submitted:${p.id}`, vars: { customer_name: owner.name, listing_title: p.title, category_name: p.category?.name || "", price: p.price > 0 ? formatKwacha(p.price) : "See listing" } });
}

export async function emitListingModeration(productId: string, decision: "APPROVED" | "PUBLISHED" | "REJECTED" | "NEEDS_CHANGES", reason?: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } }, category: true } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  const templateKey =
    decision === "APPROVED" ? "seller.listing_approved"
    : decision === "PUBLISHED" ? "seller.listing_published"
    : decision === "REJECTED" ? "seller.listing_rejected"
    : "seller.listing_needs_changes";
  await sendTemplatedEmail({
    templateKey,
    to: owner.email,
    userId: owner.id,
    dedupeKey: `listing-${decision.toLowerCase()}:${p.id}`,
    vars: {
      customer_name: owner.name,
      listing_title: p.title,
      category_name: p.category?.name || "",
      listing_url: `${U}/listing/${p.slug}`,
      edit_url: `${U}/dashboard/listings/${p.id}/edit`,
      reason: reason || "Not specified",
    },
  });
}

export async function emitListingRenewed(productId: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } } } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  await sendTemplatedEmail({ templateKey: "seller.listing_renewed", to: owner.email, userId: owner.id, dedupeKey: `listing-renewed:${p.id}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: owner.name, listing_title: p.title, expiry_date: p.expiresAt?.toLocaleDateString("en-ZM") || "", listing_url: `${U}/listing/${p.slug}` } });
}

export async function emitListingSold(productId: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } } } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  await sendTemplatedEmail({ templateKey: "seller.listing_sold", to: owner.email, userId: owner.id, dedupeKey: `listing-sold:${p.id}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: owner.name, listing_title: p.title, sold_at: new Date().toLocaleDateString("en-ZM") } });
}

export async function emitNewEnquiry(productId: string, buyerId: string | null, buyerName: string, messagePreview: string, replyUrl: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } } } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  await sendTemplatedEmail({ templateKey: "seller.new_enquiry", to: owner.email, userId: owner.id, dedupeKey: `enquiry:${productId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: owner.name, buyer_name: buyerName || "A buyer", listing_title: p.title, message_preview: messagePreview.slice(0, 160), reply_url: replyUrl.startsWith("http") ? replyUrl : `${U}${replyUrl}` } });
}

export async function emitSellerBusinessProfile(userId: string, businessName: string, profileUrl: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "seller.business_profile", to: user.email, userId, dedupeKey: `biz-profile:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, business_display_name: businessName, profile_url: profileUrl } });
}

export async function emitVerificationSubmitted(userId: string, businessName: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "seller.verification_submitted", to: user.email, userId, dedupeKey: `verif-submitted:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, business_display_name: businessName } });
  await sendAdminAlert("verification_application", {
    templateKey: "admin.verification_application",
    vars: { business_display_name: businessName, badge_type: "See queue", applicant_name: user.name, applicant_email: user.email },
    dedupeKey: `admin-verif:${userId}:${new Date().toISOString().slice(0, 10)}`,
  });
}

export async function emitVerificationDecision(userId: string, businessName: string, decision: "APPROVED" | "REJECTED" | "MORE_INFO", reason?: string, profileUrl?: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  const templateKey = decision === "APPROVED" ? "seller.verification_approved" : decision === "REJECTED" ? "seller.verification_rejected" : "seller.verification_documents";
  await sendTemplatedEmail({ templateKey, to: user.email, userId, dedupeKey: `verif-${decision.toLowerCase()}:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, business_display_name: businessName, reason: reason || "Not specified", profile_url: profileUrl || `${U}/dashboard/verification` } });
}

// ---------- Requests / quotations (RFQ) ----------
export async function emitRequestSubmitted(requestId: string): Promise<void> {
  const req = await prisma.partsRequest.findUnique({ where: { id: requestId }, include: { buyer: true, town: true } });
  if (!req) return;
  await sendTemplatedEmail({ templateKey: "buyer.request_submitted", to: req.buyer.email, userId: req.buyer.id, dedupeKey: `request-submitted:${req.id}`, vars: { customer_name: req.buyer.name, request_title: req.title, part_needed: req.title, vehicle: req.year ? `${req.year} model` : "Any vehicle", request_reference: req.ref, town_name: req.town?.name || "your area", request_url: `${U}/dashboard/my-requests` } });
}

export async function emitRequestDistributed(requestId: string, supplierCount: number): Promise<void> {
  const req = await prisma.partsRequest.findUnique({ where: { id: requestId }, include: { buyer: true } });
  if (!req) return;
  await sendTemplatedEmail({ templateKey: "buyer.request_distributed", to: req.buyer.email, userId: req.buyer.id, dedupeKey: `request-distributed:${req.id}:${supplierCount}`, vars: { customer_name: req.buyer.name, request_title: req.title, supplier_count: String(supplierCount), request_url: `${U}/dashboard/my-requests` } });
}

export async function emitQuotationToSeller(requestId: string, sellerUserId: string, extra: Record<string, unknown>): Promise<void> {
  const req = await prisma.partsRequest.findUnique({ where: { id: requestId }, include: { town: true } });
  const seller = await prisma.user.findUnique({ where: { id: sellerUserId } });
  if (!req || !seller) return;
  await sendTemplatedEmail({
    templateKey: "seller.new_quotation_request",
    to: seller.email,
    userId: seller.id,
    dedupeKey: `quote-request:${req.id}:${sellerUserId}:${new Date().toISOString().slice(0, 10)}`,
    vars: {
      customer_name: seller.name,
      request_title: req.title,
      part_needed: req.title,
      vehicle: req.year ? `${req.year} model` : "Any vehicle",
      urgency: req.urgency,
      town_name: req.town?.name || "",
      credit_cost: "1 credit",
      quote_url: `${U}/dashboard/requests`,
      ...extra,
    },
  });
}

export async function emitQuotationReceived(quotationId: string): Promise<void> {
  const q = await prisma.quotation.findUnique({ where: { id: quotationId }, include: { request: { include: { buyer: true } }, seller: { include: { user: true } }, yard: { include: { user: true } } } });
  if (!q) return;
  const buyer = q.request.buyer;
  const businessName = q.seller?.businessName || q.yard?.name || q.seller?.user?.name || q.yard?.user?.name || "A supplier";
  await sendTemplatedEmail({
    templateKey: "buyer.quotation_received",
    to: buyer.email,
    userId: buyer.id,
    dedupeKey: `quotation:${q.id}`,
    vars: {
      customer_name: buyer.name,
      business_display_name: businessName,
      request_title: q.request.title,
      part_needed: q.request.title,
      price: formatKwacha(q.price),
      currency: "ZMW",
      condition: q.partState || "See quotation",
      availability: q.leadTimeDays != null ? `Ready in ${q.leadTimeDays} day(s)` : "See quotation",
      request_url: `${U}/dashboard/my-requests`,
    },
  });
}

export async function emitQuotationAccepted(quotationId: string): Promise<void> {
  const q = await prisma.quotation.findUnique({ where: { id: quotationId }, include: { request: { include: { buyer: true } }, seller: { include: { user: true } }, yard: { include: { user: true } } } });
  if (!q) return;
  const recipient = q.seller?.user || q.yard?.user;
  if (!recipient) return;
  await sendTemplatedEmail({
    templateKey: "buyer.quotation_accepted",
    to: recipient.email,
    userId: recipient.id,
    dedupeKey: `quotation-accepted:${q.id}`,
    vars: {
      customer_name: recipient.name,
      request_title: q.request.title,
      request_ref: q.request.ref,
      buyer_name: q.request.buyer.name,
      price: formatKwacha(q.price),
      request_url: `${U}/dashboard/requests`,
    },
  });
}

// ---------- Messaging ----------
export async function emitNewMessage(conversationId: string, toUserId: string, fromName: string, preview: string): Promise<void> {
  const recipient = await prisma.user.findUnique({ where: { id: toUserId } });
  if (!recipient) return;
  await sendTemplatedEmail({
    templateKey: "seller.new_message",
    to: recipient.email,
    userId: recipient.id,
    dedupeKey: `msg:${conversationId}:${new Date().toISOString().slice(0, 10)}`,
    vars: { customer_name: recipient.name, from_name: fromName, context: "your conversation", message_preview: preview.slice(0, 160), reply_url: `${U}/dashboard/messages/${conversationId}` },
  });
}

export async function emitNewFavourite(productId: string): Promise<void> {
  const p = await prisma.product.findUnique({ where: { id: productId }, include: { seller: { include: { user: true } }, yard: { include: { user: true } } } });
  const owner = p?.seller?.user || p?.yard?.user;
  if (!p || !owner) return;
  await sendTemplatedEmail({ templateKey: "seller.new_favourite", to: owner.email, userId: owner.id, dedupeKey: `favourite:${productId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: owner.name, listing_title: p.title, listing_url: `${U}/listing/${p.slug}` } });
}

// ---------- Bookings ----------
export async function emitBookingEvent(bookingId: string, event: "SUBMITTED" | "ACCEPTED" | "REJECTED" | "RESCHEDULED" | "CANCELLED" | "COMPLETED", note?: string, newDate?: Date): Promise<void> {
  const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: { customer: true, mechanic: { include: { user: true } }, garage: { include: { user: true } }, category: true } });
  if (!b) return;
  const providerName = b.mechanic?.user?.name || b.garage?.user?.name || "the provider";
  const when = (newDate || b.scheduledFor || new Date()).toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short" });
  const templateKey =
    event === "SUBMITTED" ? "buyer.booking_submitted"
    : event === "ACCEPTED" ? "buyer.booking_accepted"
    : event === "REJECTED" ? "buyer.booking_rejected"
    : event === "RESCHEDULED" ? "buyer.booking_rescheduled"
    : event === "CANCELLED" ? "buyer.booking_cancelled"
    : "buyer.booking_completed";
  await sendTemplatedEmail({
    templateKey,
    to: b.customer.email,
    userId: b.customer.id,
    dedupeKey: `booking-${event.toLowerCase()}:${b.id}:${new Date().toISOString().slice(0, 10)}`,
    vars: {
      customer_name: b.customer.name,
      provider_name: providerName,
      service_name: b.category?.name || "Vehicle service",
      preferred_date: when,
      new_date: when,
      booking_reference: b.ref,
      booking_url: `${U}/dashboard/bookings`,
      review_url: `${U}/dashboard/bookings`,
      note: note || "",
    },
  });
}

export async function emitReviewSubmitted(userId: string, providerName: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "buyer.review_submitted", to: user.email, userId, dedupeKey: `review-submitted:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, provider_name: providerName } });
}

export async function emitDisputeUpdate(userId: string, reference: string, status: string, note: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "buyer.dispute_update", to: user.email, userId, dedupeKey: `dispute:${reference}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, dispute_reference: reference, status, note } });
}

// ---------- Billing / payments ----------
const METHOD_LABELS: Record<string, string> = {
  AIRTEL_MONEY: "Airtel Money",
  MTN_MOMO: "MTN Mobile Money",
  ZAMTEL_KWACHA: "Zamtel Kwacha",
  CARD: "Visa / Mastercard",
  BANK_TRANSFER: "Bank transfer",
  CASH: "Cash",
  MANUAL: "Manual transfer",
  OTHER: "Other",
};
export function methodLabel(m: string): string {
  return METHOD_LABELS[m] || m;
}

export async function emitPaymentReceipt(payment: Payment, description: string, orderReference: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: payment.userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: "billing.payment_receipt",
    to: payment.customerEmail || user.email,
    userId: user.id,
    dedupeKey: `receipt:${payment.id}`,
    vars: {
      customer_name: user.name,
      description,
      amount: formatKwacha(payment.amount),
      currency: payment.currency,
      method_label: methodLabel(payment.method),
      payment_reference: payment.ref,
      receipt_number: payment.receiptNumber || payment.ref,
      order_reference: orderReference || "-",
      payment_status: payment.status,
      receipt_pdf_url: `${U}/api/receipts/${payment.receiptNumber || payment.ref}/pdf`,
    },
  });
}

export async function emitPaymentFailed(payment: Payment, failureReason: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: payment.userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: "billing.payment_failed",
    to: user.email,
    userId: user.id,
    dedupeKey: `pay-failed:${payment.id}:${payment.status}`,
    vars: {
      customer_name: user.name,
      amount: formatKwacha(payment.amount),
      currency: payment.currency,
      payment_reference: payment.ref,
      failure_reason: failureReason || "The provider could not process the payment",
      retry_url: `${U}/checkout/${payment.ref}`,
    },
  });
}

export async function emitSubscriptionPurchased(userId: string, planName: string, isYearly: boolean, payment: Payment): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: "billing.subscription_purchased",
    to: user.email,
    userId,
    dedupeKey: `sub-purchased:${payment.id}`,
    vars: {
      customer_name: user.name,
      plan_name: planName,
      billing_period: isYearly ? "yearly" : "monthly",
      amount: formatKwacha(payment.amount),
      currency: payment.currency,
      payment_reference: payment.ref,
    },
  });
}

export async function emitSubscriptionActivated(userId: string, planName: string, periodEnd: Date, renewed = false, payment?: Payment): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  if (renewed && payment) {
    await sendTemplatedEmail({
      templateKey: "billing.subscription_renewed",
      to: user.email,
      userId,
      dedupeKey: `sub-renewed:${payment.id}`,
      vars: { customer_name: user.name, plan_name: planName, expiry_date: periodEnd.toLocaleDateString("en-ZM"), amount: formatKwacha(payment.amount), currency: payment.currency, receipt_number: payment.receiptNumber || payment.ref, receipt_url: `${U}/receipt/${payment.receiptNumber || payment.ref}` },
    });
  } else {
    await sendTemplatedEmail({
      templateKey: "billing.subscription_activated",
      to: user.email,
      userId,
      dedupeKey: `sub-activated:${userId}:${periodEnd.toISOString().slice(0, 10)}`,
      vars: { customer_name: user.name, plan_name: planName, expiry_date: periodEnd.toLocaleDateString("en-ZM") },
    });
  }
}

export async function emitSubscriptionCancelled(userId: string, planName: string, periodEnd: Date): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "billing.subscription_cancelled", to: user.email, userId, dedupeKey: `sub-cancelled:${userId}:${new Date().toISOString().slice(0, 10)}`, vars: { customer_name: user.name, plan_name: planName, expiry_date: periodEnd.toLocaleDateString("en-ZM") } });
}

export async function emitPlanChange(userId: string, direction: "UPGRADED" | "DOWNGRADED", oldPlan: string, newPlan: string, effective: Date): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: direction === "UPGRADED" ? "billing.plan_upgraded" : "billing.plan_downgraded",
    to: user.email,
    userId,
    dedupeKey: `plan-${direction.toLowerCase()}:${userId}:${new Date().toISOString().slice(0, 10)}`,
    vars: { customer_name: user.name, plan_name: newPlan, old_plan: oldPlan, new_plan: newPlan, effective_date: effective.toLocaleDateString("en-ZM") },
  });
}

export async function emitInvoiceGenerated(userId: string, invoiceRef: string, description: string, amount: number, status: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "billing.invoice_generated", to: user.email, userId, dedupeKey: `invoice:${invoiceRef}`, vars: { customer_name: user.name, invoice_ref: invoiceRef, description, amount: formatKwacha(amount), currency: "ZMW", invoice_status: status } });
}

export async function emitRefund(userId: string, paymentRef: string, amount: number, reason: string, completed: boolean, completedAt?: Date): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({
    templateKey: completed ? "billing.refund_completed" : "billing.refund_initiated",
    to: user.email,
    userId,
    dedupeKey: `refund:${paymentRef}:${completed ? "done" : "init"}`,
    vars: { customer_name: user.name, amount: formatKwacha(amount), currency: "ZMW", payment_reference: paymentRef, reason, completed_at: completedAt?.toLocaleString("en-ZM") || "" },
  });
}

export async function emitAdPackagePurchased(userId: string, packageName: string, payment: Payment): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "billing.ad_package_purchased", to: user.email, userId, dedupeKey: `ad-pkg:${payment.id}`, vars: { customer_name: user.name, package_name: packageName, amount: formatKwacha(payment.amount), currency: payment.currency, payment_reference: payment.ref } });
}

export async function emitFeaturedActivated(userId: string, promotionName: string, listingTitle: string, days: number, endsAt: Date, listingUrl: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "billing.featured_activated", to: user.email, userId, dedupeKey: `featured:${userId}:${listingTitle}:${endsAt.toISOString().slice(0, 10)}`, vars: { customer_name: user.name, promotion_name: promotionName, listing_title: listingTitle, duration_days: String(days), expiry_date: endsAt.toLocaleDateString("en-ZM"), listing_url: listingUrl } });
}

export async function emitLeadCreditsPurchased(userId: string, credits: number, payment: Payment, newBalance: number): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await sendTemplatedEmail({ templateKey: "billing.leads_purchased", to: user.email, userId, dedupeKey: `leads-purchased:${payment.id}`, vars: { customer_name: user.name, credits: String(credits), amount: formatKwacha(payment.amount), currency: payment.currency, new_balance: String(newBalance), receipt_number: payment.receiptNumber || payment.ref } });
}

// ---------- Admin alerts ----------
export async function emitAdminAlert(eventKey: string, vars: Record<string, unknown>, dedupeKey?: string): Promise<void> {
  const templateMap: Record<string, string> = {
    verification_application: "admin.verification_application",
    suspicious_activity: "admin.suspicious_activity",
    fraud_report: "admin.fraud_report",
    payment_webhook_failure: "admin.payment_webhook_failure",
    repeated_payment_failures: "admin.repeated_payment_failures",
    unusual_payment_activity: "admin.unusual_payment_activity",
    new_advertiser: "admin.new_advertiser",
    new_campaign: "admin.new_campaign",
    refund_request: "admin.refund_request",
    support_ticket: "admin.support_ticket",
    critical_error: "admin.critical_error",
    reconciliation_mismatch: "admin.reconciliation_mismatch",
    provider_down: "admin.provider_down",
  };
  const templateKey = templateMap[eventKey] || "admin.critical_error";
  await sendAdminAlert(eventKey, { templateKey, vars, dedupeKey: dedupeKey ? dedupeKey : `${eventKey}:${Date.now()}` });
}

export async function emitNewAdvertiser(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await emitAdminAlert("new_advertiser", { advertiser_name: user.name, advertiser_email: user.email }, `new-advertiser:${userId}`);
}

export async function emitNewCampaign(userId: string, placement: string, amount: number): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  await emitAdminAlert("new_campaign", { advertiser_name: user.name, placement, amount: formatKwacha(amount), currency: "ZMW" }, `new-campaign:${userId}:${placement}:${new Date().toISOString().slice(0, 10)}`);
}

export async function emitFraudReport(reporterLabel: string, targetLabel: string, reason: string): Promise<void> {
  await emitAdminAlert("fraud_report", { reporter_label: reporterLabel, target_label: targetLabel, reason }, `fraud:${targetLabel}:${reason}`.slice(0, 140));
}

export async function emitSuspiciousActivity(activityType: string, detail: string, userLabel: string): Promise<void> {
  await emitAdminAlert("suspicious_activity", { activity_type: activityType, detail, user_label: userLabel, event_time: new Date().toLocaleString("en-ZM") }, `suspicious:${activityType}:${userLabel}`.slice(0, 140));
}
