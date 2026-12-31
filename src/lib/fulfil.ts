// Payment fulfilment: what happens when a payment completes.
// Kept separate so the payment layer stays provider-agnostic.
import "server-only";
import { prisma } from "./db";
import { invalidateSettings } from "./settings";
import { notify } from "./notify";
import { formatKwacha } from "./money";
import type { Payment } from "@prisma/client";

export async function fulfilPayment(payment: Payment): Promise<void> {
  const meta = safeJson(payment.meta);

  switch (payment.purpose) {
    case "SUBSCRIPTION": {
      // Activate/extend the subscription recorded in meta
      const planId = meta.planId as string;
      const isYearly = !!meta.isYearly;
      if (!planId) break;
      const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
      if (!plan) break;
      const months = isYearly ? 12 : 1;
      const existing = await prisma.subscription.findFirst({
        where: { userId: payment.userId, planId, status: "ACTIVE" },
        orderBy: { currentPeriodEnd: "desc" },
      });
      const base = existing && existing.currentPeriodEnd > new Date() ? existing.currentPeriodEnd : new Date();
      const periodEnd = new Date(base);
      periodEnd.setMonth(periodEnd.getMonth() + months);
      if (existing) {
        await prisma.subscription.update({
          where: { id: existing.id },
          data: { currentPeriodEnd: periodEnd, status: "ACTIVE", paymentId: payment.id, isYearly },
        });
      } else {
        await prisma.subscription.create({
          data: {
            userId: payment.userId,
            planId,
            status: "ACTIVE",
            currentPeriodEnd: periodEnd,
            paymentId: payment.id,
            isYearly,
          },
        });
      }
      // Grant monthly lead credits included in the plan
      if (plan.leadCreditsPerMonth > 0) {
        await grantLeadCredits(payment.userId, plan.leadCreditsPerMonth, "SUBSCRIPTION_GRANT", payment.id);
      }
      await notify(payment.userId, {
        type: "PAYMENT",
        title: "Subscription activated",
        body: `${plan.name} is now active until ${periodEnd.toDateString()}.`,
        link: "/dashboard/billing",
      });
      break;
    }

    case "PROMOTION": {
      const productId = meta.productId as string;
      const promoCode = meta.promoCode as string;
      const days = (meta.durationDays as number) || 7;
      if (!productId || !promoCode) break;
      const now = new Date();
      const endsAt = new Date(now.getTime() + days * 24 * 3600_000);
      await prisma.listingPromotion.create({
        data: { productId, promoCode, paymentId: payment.id, endsAt, status: "ACTIVE" },
      });
      // Apply the promotion window onto the product fields
      const data: Record<string, Date> = {};
      if (promoCode.startsWith("BOOST") || promoCode === "TOP_SEARCH" || promoCode === "CATEGORY_7D") data.featuredUntil = endsAt;
      if (promoCode === "HOMEPAGE_7D") data.homepageFeaturedUntil = endsAt;
      if (promoCode === "CATEGORY_7D") data.categoryFeaturedUntil = endsAt;
      if (promoCode === "URGENT") data.urgentUntil = endsAt;
      if (promoCode === "TOP_SEARCH") data.topSearchUntil = endsAt;
      await prisma.product.update({ where: { id: productId }, data });
      await notify(payment.userId, {
        type: "PAYMENT",
        title: "Promotion activated",
        body: `Your listing promotion is live for ${days} days.`,
        link: "/dashboard/listings",
      });
      break;
    }

    case "LEAD_CREDITS": {
      const credits = (meta.credits as number) || 0;
      if (credits > 0) await grantLeadCredits(payment.userId, credits, "PURCHASE", payment.id);
      await notify(payment.userId, {
        type: "PAYMENT",
        title: "Lead credits purchased",
        body: `${credits} lead credits added to your account.`,
        link: "/dashboard/leads",
      });
      break;
    }

    case "BOOKING": {
      const bookingId = meta.bookingId as string;
      if (bookingId) {
        await prisma.booking.update({
          where: { id: bookingId },
          data: { paymentId: payment.id, status: "ACCEPTED" },
        });
        await notify(payment.userId, {
          type: "BOOKING",
          title: "Booking payment received",
          body: `Your booking payment of ${formatKwacha(payment.amount)} was received.`,
          link: "/dashboard/bookings",
        });
      }
      break;
    }

    case "BOOKING_COMMISSION": {
      const bookingId = meta.bookingId as string;
      if (bookingId) {
        await prisma.commission.updateMany({
          where: { bookingId, status: { in: ["DUE", "INVOICED"] } },
          data: { status: "PAID", paymentId: payment.id },
        });
      }
      break;
    }

    case "ADVERTISING": {
      const campaignId = meta.campaignId as string;
      if (campaignId) {
        await prisma.adCampaign.update({
          where: { id: campaignId },
          data: { status: "PENDING_REVIEW" },
        });
        await notify(payment.userId, {
          type: "PAYMENT",
          title: "Campaign submitted for review",
          body: "Our advertising team will review and approve your campaign.",
          link: "/dashboard/ads",
        });
      }
      break;
    }

    case "STOREFRONT": {
      const sellerId = meta.sellerId as string;
      if (sellerId) {
        await prisma.sellerProfile.update({
          where: { id: sellerId },
          data: { storeEnabled: true },
        });
        await notify(payment.userId, {
          type: "PAYMENT",
          title: "Premium storefront active",
          body: "Your branded storefront is now live.",
          link: "/dashboard/storefront",
        });
      }
      break;
    }

    case "VERIFICATION": {
      const verificationId = meta.verificationId as string;
      if (verificationId) {
        await prisma.businessVerification.update({
          where: { id: verificationId },
          data: { feeRef: payment.ref },
        });
      }
      break;
    }

    default:
      break;
  }
}

export async function grantLeadCredits(
  userId: string,
  credits: number,
  reason: "PURCHASE" | "SUBSCRIPTION_GRANT" | "REFUND" | "ADMIN_ADJUST",
  paymentId?: string,
  note?: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const last = await tx.leadTransaction.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    const balanceAfter = (last?.balanceAfter ?? 0) + credits;
    await tx.leadTransaction.create({
      data: { userId, delta: credits, reason, balanceAfter, paymentId, note },
    });
  });
}

export async function spendLeadCredit(userId: string, requestId?: string, note?: string): Promise<boolean> {
  // Atomic spend: only one concurrent request can pass the balance check.
  const spent = await prisma.$transaction(async (tx) => {
    const last = await tx.leadTransaction.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    const balance = last?.balanceAfter ?? 0;
    if (balance < 1) return false;
    await tx.leadTransaction.create({
      data: { userId, delta: -1, reason: "SPEND", balanceAfter: balance - 1, requestId, note },
    });
    return true;
  });
  return spent;
}

export async function leadBalance(userId: string): Promise<number> {
  const last = await prisma.leadTransaction.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return last?.balanceAfter ?? 0;
}

function safeJson(s: string | null): Record<string, unknown> {
  if (!s) return {};
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
