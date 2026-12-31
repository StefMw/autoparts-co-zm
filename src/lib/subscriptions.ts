// Subscription limits + seller helpers
import "server-only";
import { prisma } from "./db";

export interface ActivePlan {
  planId: string;
  planCode: string;
  planName: string;
  listingLimit: number;
  leadCreditsPerMonth: number;
  analytics: boolean;
  bulkUpload: boolean;
  featuredEligible: boolean;
  prioritySupport: boolean;
  storefrontIncluded: boolean;
  commissionDiscountPct: number;
  currentPeriodEnd: Date | null;
}

/** Best active subscription plan for a user (audience-specific). */
export async function activePlan(userId: string, audience?: "SELLER" | "MECHANIC" | "GARAGE"): Promise<ActivePlan | null> {
  const subs = await prisma.subscription.findMany({
    where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: new Date() } },
    include: { plan: true },
    orderBy: { currentPeriodEnd: "desc" },
  });
  const filtered = audience ? subs.filter((s) => s.plan.audience === audience) : subs;
  const sub = filtered[0];
  if (!sub) return null;
  return {
    planId: sub.plan.id,
    planCode: sub.plan.code,
    planName: sub.plan.name,
    listingLimit: sub.plan.activeListingLimit,
    leadCreditsPerMonth: sub.plan.leadCreditsPerMonth,
    analytics: sub.plan.analytics,
    bulkUpload: sub.plan.bulkUpload,
    featuredEligible: sub.plan.featuredEligible,
    prioritySupport: sub.plan.prioritySupport,
    storefrontIncluded: sub.plan.storefrontIncluded,
    commissionDiscountPct: sub.plan.commissionDiscountPct,
    currentPeriodEnd: sub.currentPeriodEnd,
  };
}

export async function listingUsage(userId: string): Promise<{ active: number; limit: number; canCreate: boolean; yard?: boolean }> {
  // Role-aware: both SELLER and BREAKING_YARD accounts hold listings against
  // their plan. Yards use SELLER-audience plans (their listings count against
  // the same allowance). Without a profile there is nothing to count.
  const [profile, yard] = await Promise.all([
    prisma.sellerProfile.findUnique({ where: { userId } }),
    prisma.breakingYardProfile.findUnique({ where: { userId } }),
  ]);
  if (!profile && !yard) return { active: 0, limit: 0, canCreate: false };
  const active = await prisma.product.count({
    where: {
      OR: [
        ...(profile ? [{ sellerId: profile.id }] : []),
        ...(yard ? [{ yardId: yard.id }] : []),
      ],
      status: { in: ["ACTIVE", "PENDING_APPROVAL", "PAUSED"] },
    },
  });
  const plan = await activePlan(userId, "SELLER");
  const limit = plan?.listingLimit ?? 3; // FREE default
  return { active, limit, canCreate: active < limit, yard: !!yard };
}
