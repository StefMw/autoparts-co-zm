"use server";

import { revalidatePath } from "next/cache";
import { requireUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { initiatePayment, completePayment } from "@/lib/payments";
import { storefrontPrice, verificationFee, getSetting } from "@/lib/settings";
import { notify } from "@/lib/notify";
import { emitInvoiceGenerated } from "@/lib/email/events";
import { invoiceRef, formatKwacha } from "@/lib/money";
import type { PaymentMethod, BadgeType } from "@prisma/client";

// ---------------- Subscribe to a plan ----------------
export async function subscribeAction(input: { planId: string; isYearly: boolean; method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; instructions?: string; checkoutUrl?: string }> {
  const user = await requireUser();
  const plan = await prisma.subscriptionPlan.findUnique({ where: { id: input.planId } });
  if (!plan || !plan.active) return { ok: false, error: "Plan not available" };

  // Plan-audience gating: only roles matching the plan's audience (yards buy
  // SELLER-audience plans; admins may purchase on behalf of any audience).
  const allowed: Record<string, string[]> = {
    SELLER: ["SELLER", "BREAKING_YARD"],
    MECHANIC: ["MECHANIC"],
    GARAGE: ["GARAGE"],
  };
  const permitted = user.role === "ADMIN"
    ? ["SELLER", "MECHANIC", "GARAGE"]
    : allowed[plan.audience] ?? [];
  if (!permitted.includes(user.role)) {
    return { ok: false, error: "This plan is not available for your account type" };
  }

  const amount = input.isYearly ? plan.priceYearly ?? plan.priceMonthly * 12 : plan.priceMonthly;
  const res = await initiatePayment({
    userId: user.id,
    purpose: "SUBSCRIPTION",
    amount,
    method: input.method,
    idempotencyKey: `sub:${user.id}:${input.planId}:${input.isYearly ? "y" : "m"}:${new Date().toISOString().slice(0, 10)}`,
    meta: { planId: input.planId, isYearly: input.isYearly, planCode: plan.code },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, amount, `${plan.name} subscription (${input.isYearly ? "yearly" : "monthly"})`);
  revalidatePath("/dashboard/billing");
  return { ok: true, paymentRef: res.paymentRef, instructions: res.instructions, checkoutUrl: res.checkoutUrl };
}

// ---------------- Buy lead credits ----------------
export async function buyLeadCreditsAction(input: { packageId: string; method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; instructions?: string; checkoutUrl?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE", "ADMIN"]);
  const pack = await prisma.leadPackage.findUnique({ where: { id: input.packageId } });
  if (!pack || !pack.active) return { ok: false, error: "Package not available" };

  const res = await initiatePayment({
    userId: user.id,
    purpose: "LEAD_CREDITS",
    amount: pack.price,
    method: input.method,
    idempotencyKey: `leads:${user.id}:${input.packageId}`,
    meta: { credits: pack.credits },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, pack.price, `${pack.credits} lead credits`);
  revalidatePath("/dashboard/leads");
  return { ok: true, paymentRef: res.paymentRef, instructions: res.instructions, checkoutUrl: res.checkoutUrl };
}

// ---------------- Buy a listing promotion (boost) ----------------
export async function buyPromotionAction(input: { productId: string; promoCode: string; method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; instructions?: string; checkoutUrl?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const product = await prisma.product.findUnique({ where: { id: input.productId } });
  if (!product) return { ok: false, error: "Listing not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  const promo = await prisma.promotionProduct.findUnique({ where: { code: input.promoCode } });
  if (!promo || !promo.active) return { ok: false, error: "Promotion not available" };

  const res = await initiatePayment({
    userId: user.id,
    purpose: "PROMOTION",
    amount: promo.price,
    method: input.method,
    idempotencyKey: `promo:${input.productId}:${input.promoCode}:${new Date().toISOString().slice(0, 10)}`,
    meta: { productId: input.productId, promoCode: promo.code, durationDays: promo.durationDays },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, promo.price, `${promo.name} - ${product.title.slice(0, 40)}`);
  revalidatePath("/dashboard/listings");
  return { ok: true, paymentRef: res.paymentRef, instructions: res.instructions, checkoutUrl: res.checkoutUrl };
}

// ---------------- Premium storefront ----------------
export async function buyStorefrontAction(input: { method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; instructions?: string; checkoutUrl?: string }> {
  const user = await requireRole(["SELLER", "ADMIN"]);
  const profile = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { ok: false, error: "Seller profile missing" };
  if (profile.storeEnabled) return { ok: false, error: "Storefront already active" };
  const price = await storefrontPrice();

  const res = await initiatePayment({
    userId: user.id,
    purpose: "STOREFRONT",
    amount: price,
    method: input.method,
    idempotencyKey: `storefront:${profile.id}`,
    meta: { sellerId: profile.id },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, price, "Premium storefront (monthly)");
  revalidatePath("/dashboard/storefront");
  return { ok: true, paymentRef: res.paymentRef, instructions: res.instructions, checkoutUrl: res.checkoutUrl };
}

// ---------------- Business verification application ----------------
export async function applyVerificationAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { error: "Please log in" };
  }
  if (!["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"].includes(user.role)) {
    return { error: "Verification is for business accounts" };
  }
  const badgeType = String(formData.get("badgeType") || "") as BadgeType;
  const businessName = String(formData.get("businessName") || "").trim();
  const regNumber = String(formData.get("regNumber") || "").trim() || null;
  const tpin = String(formData.get("tpin") || "").trim() || null;
  const nrcNumber = String(formData.get("nrcNumber") || "").trim() || null;
  const addressText = String(formData.get("addressText") || "").trim() || null;
  const documents = formData.getAll("documents").map(String).filter(Boolean);

  const validBadges: BadgeType[] = ["VERIFIED_SELLER", "VERIFIED_GARAGE", "VERIFIED_MECHANIC", "VERIFIED_BREAKING_YARD"];
  if (!validBadges.includes(badgeType)) return { error: "Select a badge type" };
  if (!businessName) return { error: "Business name is required" };
  if (documents.length === 0) return { error: "Attach at least one supporting document (registration certificate, NRC, or photos of your premises)" };

  const existing = await prisma.businessVerification.findFirst({
    where: { userId: user.id, status: "PENDING" },
  });
  if (existing) return { error: "You already have an application under review" };

  const fee = await verificationFee();
  const feeRequired = await getSetting<boolean>("verification.fee_required", true);

  const verification = await prisma.businessVerification.create({
    data: {
      userId: user.id,
      badgeType,
      businessName,
      regNumber, tpin, nrcNumber, addressText,
      documents: JSON.stringify(documents),
      status: "PENDING",
    },
  });

  if (feeRequired && fee > 0) {
    const res = await initiatePayment({
      userId: user.id,
      purpose: "VERIFICATION",
      amount: fee,
      idempotencyKey: `verify:${verification.id}`,
      meta: { verificationId: verification.id },
    });
    if (res.ok) {
      await createInvoiceForPayment(user.id, res.paymentRef, fee, "Business verification application fee");
    }
  }

  await notify(user.id, {
    type: "SYSTEM",
    title: "Verification application received",
    body: "Our team reviews applications within 2-3 business days. Payment (where applicable) does not guarantee approval.",
    link: "/dashboard/verification",
  });
  revalidatePath("/dashboard/verification");
  return { ok: true };
}

// ---------------- Bookings: provider accepts/rejects/completes ----------------
export async function providerBookingAction(bookingId: string, action: "ACCEPT" | "REJECT" | "COMPLETE" | "QUOTE", quotedAmount?: number, note?: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["MECHANIC", "GARAGE", "ADMIN"]);
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { mechanic: true, garage: true, category: true } });
  if (!booking) return { ok: false, error: "Booking not found" };
  if (user.role !== "ADMIN" && booking.mechanic?.userId !== user.id && booking.garage?.userId !== user.id) {
    return { ok: false, error: "Not your booking" };
  }

  if (action === "ACCEPT") {
    if (booking.quotedAmount && booking.quotedAmount > 0) {
      // Paid bookings advance through the payment flow
      await prisma.booking.update({ where: { id: bookingId }, data: { status: "ACCEPTED" } });
    } else {
      await prisma.booking.update({ where: { id: bookingId }, data: { status: "ACCEPTED" } });
    }
  } else if (action === "REJECT") {
    await prisma.booking.update({ where: { id: bookingId }, data: { status: "REJECTED", providerNote: note || "Declined by provider" } });
  } else if (action === "COMPLETE") {
    if (booking.status === "COMPLETED" || booking.status === "CANCELLED" || booking.status === "REJECTED") {
      return { ok: false, error: "This booking is already closed" };
    }
    // commission record
    const pct = booking.commissionPct ?? (await getSetting<number>("booking.default_commission_pct", 8));
    const commissionAmount = booking.quotedAmount ? Math.round(((booking.quotedAmount * pct) / 100) * 100) / 100 : null;
    await prisma.booking.update({ where: { id: bookingId }, data: { status: "COMPLETED", completedAt: new Date(), finalAmount: booking.quotedAmount, commissionAmount } });
    if (commissionAmount && commissionAmount > 0) {
      const base = booking.finalAmount ?? booking.quotedAmount ?? 0;
      const amount = Math.round(((base * pct) / 100) * 100) / 100;
      if (amount > 0) {
        const dupe = await prisma.commission.findFirst({ where: { bookingId, status: { in: ["DUE", "PAID"] } } });
        if (!dupe) {
          await prisma.commission.create({ data: { bookingId, amount, pct, status: "DUE" } });
        }
      }
    }
  } else if (action === "QUOTE") {
    if (!quotedAmount || quotedAmount <= 0) return { ok: false, error: "Enter a valid quotation amount" };
    await prisma.booking.update({ where: { id: bookingId }, data: { status: "QUOTED", quotedAmount } });
  }

  await notify(booking.customerId, {
    type: "BOOKING",
    title: `Booking ${booking.ref} ${action === "QUOTE" ? "quoted" : action === "COMPLETE" ? "completed" : action === "ACCEPT" ? "confirmed" : "declined"}`,
    body: action === "QUOTE" ? `The provider quoted ${formatKwacha(quotedAmount || 0)}.` : note || undefined,
    link: "/dashboard/bookings",
  });
  revalidatePath("/dashboard/bookings");
  return { ok: true };
}

// ---------------- Customer booking actions ----------------
export async function customerBookingAction(bookingId: string, action: "CANCEL" | "CONFIRM"): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) return { ok: false, error: "Booking not found" };
  if (booking.customerId !== user.id) return { ok: false, error: "Not your booking" };

  if (action === "CANCEL") {
    if (["COMPLETED"].includes(booking.status)) return { ok: false, error: "Completed bookings cannot be cancelled" };
    if (booking.status === "CANCELLED" || booking.status === "REJECTED") return { ok: false, error: "Booking already closed" };
    await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED", cancelReason: "Cancelled by customer" } });
  } else if (action === "CONFIRM") {
    // Guard: only a QUOTED/ACCEPTED booking can be confirmed by the customer.
    if (!['QUOTED', 'ACCEPTED'].includes(booking.status)) {
      return { ok: false, error: "This booking cannot be confirmed in its current state" };
    }
    await prisma.booking.update({ where: { id: bookingId }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
  }
  revalidatePath("/dashboard/bookings");
  return { ok: true };
}

/** Reschedule a booking (customer or provider) — spec Part 3.5/13.5. */
export async function rescheduleBookingAction(bookingId: string, newDateISO: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { mechanic: { include: { user: true } }, garage: { include: { user: true } }, category: true } });
  if (!booking) return { ok: false, error: "Booking not found" };
  const isCustomer = booking.customerId === user.id;
  const isProvider = booking.mechanic?.userId === user.id || booking.garage?.userId === user.id || user.role === "ADMIN";
  if (!isCustomer && !isProvider) return { ok: false, error: "Not your booking" };
  if (["CANCELLED", "COMPLETED", "REJECTED"].includes(booking.status)) {
    return { ok: false, error: "Closed bookings cannot be rescheduled" };
  }
  const newDate = new Date(newDateISO);
  if (isNaN(newDate.getTime()) || newDate.getTime() < Date.now() - 60_000) {
    return { ok: false, error: "Pick a future date and time" };
  }
  await prisma.booking.update({ where: { id: bookingId }, data: { scheduledFor: newDate } });
  const otherId = isCustomer ? (booking.mechanic?.userId || booking.garage?.userId) : booking.customerId;
  if (otherId) {
    await notify(otherId, {
      type: "BOOKING",
      title: `Booking ${booking.ref} rescheduled`,
      body: `New preferred time: ${newDate.toLocaleString("en-ZM")}.`,
      link: "/dashboard/bookings",
    });
    const { emitBookingEvent } = await import("@/lib/email/events");
    await emitBookingEvent(bookingId, "RESCHEDULED", undefined, newDate).catch(() => {});
  }
  revalidatePath("/dashboard/bookings");
  return { ok: true };
}

// ---------------- Pay for a booking (quote-based) ----------------
export async function payBookingAction(input: { bookingId: string; method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; instructions?: string; checkoutUrl?: string }> {
  const user = await requireUser();
  const booking = await prisma.booking.findUnique({ where: { id: input.bookingId } });
  if (!booking) return { ok: false, error: "Booking not found" };
  if (booking.customerId !== user.id) return { ok: false, error: "Not your booking" };
  if (!booking.quotedAmount || booking.quotedAmount <= 0) return { ok: false, error: "No quotation to pay yet" };
  if (!['QUOTED', 'ACCEPTED', 'CONFIRMED', 'PENDING'].includes(booking.status)) {
    return { ok: false, error: "This booking can no longer be paid" };
  }

  const res = await initiatePayment({
    userId: user.id,
    purpose: "BOOKING",
    amount: booking.quotedAmount,
    method: input.method,
    idempotencyKey: `booking:${booking.id}:${booking.quotedAmount}:${booking.status}`,
    meta: { bookingId: booking.id },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, booking.quotedAmount, `Booking ${booking.ref}`);
  revalidatePath("/dashboard/bookings");
  return { ok: true, paymentRef: res.paymentRef, instructions: res.instructions, checkoutUrl: res.checkoutUrl };
}

// ---------------- Booking commission payment (Part 11.5) ----------------
export async function payCommissionAction(input: { bookingId: string; method?: PaymentMethod }): Promise<{ ok: boolean; error?: string; paymentRef?: string; checkoutUrl?: string; instructions?: string }> {
  const user = await requireRole(["MECHANIC", "GARAGE", "ADMIN"]);
  const booking = await prisma.booking.findUnique({ where: { id: input.bookingId }, include: { mechanic: true, garage: true } });
  if (!booking) return { ok: false, error: "Booking not found" };
  const isProvider = booking.mechanic?.userId === user.id || booking.garage?.userId === user.id || user.role === "ADMIN";
  if (!isProvider) return { ok: false, error: "Not your booking" };
  if (booking.status !== "COMPLETED") return { ok: false, error: "Commission is due only after a booking is completed" };

  const commission = await prisma.commission.findFirst({ where: { bookingId: booking.id, status: "DUE" } });
  if (!commission) return { ok: false, error: "No commission due on this booking" };

  const res = await initiatePayment({
    userId: user.id,
    purpose: "BOOKING_COMMISSION",
    amount: commission.amount,
    method: input.method,
    idempotencyKey: `bkcomm:${commission.id}`,
    meta: { commissionId: commission.id, bookingId: booking.id },
  });
  if (!res.ok) return { ok: false, error: res.error };
  await createInvoiceForPayment(user.id, res.paymentRef, commission.amount, `Booking commission ${booking.ref}`);
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/billing");
  return { ok: true, paymentRef: res.paymentRef, checkoutUrl: res.checkoutUrl, instructions: res.instructions };
}

// ---------------- Reviews ----------------
export async function submitReviewAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { error: "Please log in" };
  }
  const targetType = String(formData.get("targetType") || "");
  const rating = parseInt(String(formData.get("rating") || ""), 10);
  const body = String(formData.get("body") || "").trim();
  const title = String(formData.get("title") || "").trim() || null;
  const targetId = String(formData.get("targetId") || "");
  const bookingId = String(formData.get("bookingId") || "") || null;

  if (!["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"].includes(targetType)) return { error: "Invalid review target" };
  if (!rating || rating < 1 || rating > 5) return { error: "Select a star rating" };
  if (body.length < 10) return { error: "Write at least 10 characters" };

  // One review per target per author
  const dupe = await prisma.review.findFirst({
    where: { authorId: user.id, targetType: targetType as never, sellerId: targetType === "SELLER" ? targetId : undefined, yardId: targetType === "BREAKING_YARD" ? targetId : undefined, mechanicId: targetType === "MECHANIC" ? targetId : undefined, garageId: targetType === "GARAGE" ? targetId : undefined },
  });
  if (dupe) return { error: "You have already reviewed this business" };

  const verifiedBooking = bookingId ? !!(await prisma.booking.findFirst({ where: { id: bookingId, customerId: user.id, status: "COMPLETED" } })) : false;

  await prisma.review.create({
    data: {
      authorId: user.id,
      targetType: targetType as never,
      sellerId: targetType === "SELLER" ? targetId : null,
      yardId: targetType === "BREAKING_YARD" ? targetId : null,
      mechanicId: targetType === "MECHANIC" ? targetId : null,
      garageId: targetType === "GARAGE" ? targetId : null,
      bookingId: verifiedBooking ? bookingId : null,
      rating, title, body,
      verifiedBooking,
    },
  });

  // Recompute aggregates
  const where = targetType === "SELLER" ? { sellerId: targetId } : targetType === "BREAKING_YARD" ? { yardId: targetId } : targetType === "MECHANIC" ? { mechanicId: targetId } : { garageId: targetId };
  const agg = await prisma.review.aggregate({ where, _avg: { rating: true }, _count: { rating: true } });
  const profileUpdate = {
    ratingAvg: Math.round((agg._avg.rating || 0) * 10) / 10,
    ratingCount: agg._count.rating,
  };
  if (targetType === "SELLER") await prisma.sellerProfile.update({ where: { id: targetId }, data: profileUpdate });
  if (targetType === "YARD") await prisma.breakingYardProfile.update({ where: { id: targetId }, data: profileUpdate });
  if (targetType === "MECHANIC") await prisma.mechanicProfile.update({ where: { id: targetId }, data: profileUpdate });
  if (targetType === "GARAGE") await prisma.garageProfile.update({ where: { id: targetId }, data: profileUpdate });

  return { ok: true };
}

// ---------------- Saved searches ----------------
export async function saveSearchAction(input: { name: string; queryJson: string; alerts?: boolean }): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  if (!input.name.trim()) return { ok: false, error: "Give the search a name" };
  await prisma.savedSearch.create({
    data: { userId: user.id, name: input.name.trim().slice(0, 80), queryJson: input.queryJson, alerts: input.alerts ?? true },
  });
  revalidatePath("/dashboard/saved-searches");
  return { ok: true };
}

export async function deleteSavedSearchAction(id: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await prisma.savedSearch.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard/saved-searches");
  return { ok: true };
}

// ---------------- User vehicle garage ----------------
export async function addUserVehicleAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { error: "Please log in" };
  }
  const makeId = String(formData.get("makeId") || "");
  const modelId = String(formData.get("modelId") || "");
  const engineId = String(formData.get("engineId") || "") || null;
  const year = parseInt(String(formData.get("year") || ""), 10) || null;
  const regPlate = String(formData.get("regPlate") || "").trim() || null;
  const nickname = String(formData.get("nickname") || "").trim() || null;
  if (!makeId || !modelId) return { error: "Select make and model" };
  await prisma.userVehicle.create({ data: { userId: user.id, makeId, modelId, engineId, year, regPlate, nickname } });
  revalidatePath("/dashboard/vehicles");
  return { ok: true };
}

export async function removeUserVehicleAction(id: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await prisma.userVehicle.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard/vehicles");
  return { ok: true };
}

// ---------------- Notifications ----------------
export async function markAllNotificationsReadAction(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  return { ok: true };
}

// ---------------- Invoices ----------------
async function createInvoiceForPayment(userId: string, paymentRef: string, amount: number, description: string) {
  const payment = await prisma.payment.findUnique({ where: { ref: paymentRef }, select: { id: true } });
  const invoice = await prisma.invoice.create({
    data: {
      ref: invoiceRef(),
      userId,
      paymentId: payment?.id,
      items: JSON.stringify([{ description, amount }]),
      amount,
      status: "UNPAID",
    },
  });
  await emitInvoiceGenerated(userId, invoice.ref, description, amount, invoice.status);
}

// NOTE: invoices are marked PAID only inside the server-side fulfilment pipeline
// (lib/fulfil.ts) when a payment reaches SUCCESSFUL — never via a client-invokable action.

// ---------------- Payment confirmations (manual reference submission) ----------------
export async function confirmManualPaymentAction(
  _prev: { error?: string; ok?: boolean; paymentRef?: string } | null,
  formData: FormData
) {
  const user = await requireUser();
  const paymentRef = String(formData.get("paymentRef") || "").trim();
  const providerRef = String(formData.get("providerRef") || "").trim();
  const method = String(formData.get("method") || "MTN_MOMO") as PaymentMethod;
  if (!paymentRef) return { error: "Enter the payment reference" };

  const payment = await prisma.payment.findUnique({ where: { ref: paymentRef } });
  if (!payment) return { error: "Payment reference not found" };
  if (payment.userId !== user.id) return { error: "This payment belongs to a different account" };
  if (payment.status === "COMPLETED" || payment.status === "SUCCESSFUL") return { ok: true, paymentRef };
  if (["REFUNDED", "FAILED", "REFUND_PENDING", "PARTIALLY_REFUNDED"].includes(payment.status)) return { error: "This payment can no longer be confirmed" };

  // Attach the submitted provider reference and method, then await admin/provider verification.
  // NOTE: a browser-side message NEVER activates a paid service - admin verification
  // (or provider webhook) is required, matching the security requirements.
  await prisma.payment.update({
    where: { id: payment.id },
    data: { providerRef, method, status: "AWAITING_VERIFICATION", verificationNote: "Customer submitted reference; awaiting verification" },
  });
  revalidatePath("/dashboard/billing");
  return { ok: true, paymentRef };
}
