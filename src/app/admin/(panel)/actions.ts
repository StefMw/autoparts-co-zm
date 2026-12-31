"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, isAdminRole, canAccessAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { completePayment, failPayment, initiateRefund } from "@/lib/payments";
import { setSetting, invalidateSettings } from "@/lib/settings";
import { notify } from "@/lib/notify";
import { hashPassword } from "@/lib/auth";
import { emitListingModeration, emitAccountStatus, emitVerificationDecision } from "@/lib/email/events";
import type { AdminRole, UserRole, AccountStatus, PaymentStatus, CampaignStatus, VerificationStatus } from "@prisma/client";

// ---------- helpers ----------
async function requireAdminFor(area: string) {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role, user.adminRole)) throw new Error("FORBIDDEN");
  if (!canAccessAdmin(user.adminRole, area)) throw new Error("FORBIDDEN_AREA");
  return user;
}

async function audit(actorId: string | undefined, action: string, entityType: string, entityId?: string, meta?: Record<string, unknown>) {
  await prisma.auditLog.create({
    data: { actorId, action, entityType, entityId, meta: meta ? JSON.stringify(meta) : undefined },
  });
}

// ---------- Users ----------
export async function adminUpdateUserStatusAction(userId: string, status: AccountStatus, note?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("users");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { ok: false, error: "User not found" };
  if (user.role === "ADMIN" && user.adminRole === "SUPER_ADMIN" && user.id !== admin.id) {
    return { ok: false, error: "Super-admin accounts cannot be modified" };
  }
  await prisma.user.update({ where: { id: userId }, data: { accountStatus: status } });
  await audit(admin.id, `user.${status.toLowerCase()}`, "User", userId, { email: user.email, note });
  if (status === "SUSPENDED" || status === "BANNED") {
    await notify(userId, {
      type: "SYSTEM",
      title: status === "BANNED" ? "Account banned" : "Account suspended",
      body: note || "Contact support@autoparts.co.zm for reinstatement.",
    });
    await emitAccountStatus(userId, "SUSPENDED", note || "Contact support@autoparts.co.zm for reinstatement.").catch(() => {});
  }
  if (status === "ACTIVE") {
    await emitAccountStatus(userId, "ACTIVATED", note || "").catch(() => {});
  }
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function adminUpdateUserRoleAction(userId: string, role: UserRole, adminRole?: AdminRole | null): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("users");
  // SECURITY: changing account roles (incl. granting SUPER_ADMIN) is
  // reserved to Super Administrators only.
  if (admin.adminRole !== "SUPER_ADMIN") {
    return { ok: false, error: "Only Super Administrators can change account roles" };
  }
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, error: "User not found" };
  if (target.role === "ADMIN" && target.adminRole === "SUPER_ADMIN" && target.id !== admin.id) {
    return { ok: false, error: "Super-admin accounts cannot be modified" };
  }
  await prisma.user.update({ where: { id: userId }, data: { role, adminRole: role === "ADMIN" ? adminRole ?? "ADMIN" : null } });
  await audit(admin.id, "user.role_change", "User", userId, { role, adminRole });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function adminResetUserPasswordAction(userId: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("users");
  // SECURITY: resetting another administrator's password is super-admin only.
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, error: "User not found" };
  if (target.role === "ADMIN" && admin.adminRole !== "SUPER_ADMIN") {
    return { ok: false, error: "Only Super Administrators can reset administrator passwords" };
  }
  if (target.role === "ADMIN" && target.adminRole === "SUPER_ADMIN" && target.id !== admin.id) {
    return { ok: false, error: "Super-admin accounts cannot be modified" };
  }
  if (newPassword.length < 8) return { ok: false, error: "Password must be at least 8 characters" };
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } } });
  await audit(admin.id, "user.password_reset", "User", userId);
  await notify(userId, { type: "SYSTEM", title: "Password reset by administrator", body: "An administrator reset your account password. All other sessions were signed out." });
  revalidatePath("/admin/users");
  return { ok: true };
}

// ---------- Listings moderation ----------
export async function adminModerateListingAction(productId: string, action: "APPROVE" | "REJECT" | "REMOVE" | "FEATURE", reason?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("listings");
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, error: "Listing not found" };

  if (action === "APPROVE") {
    await prisma.product.update({ where: { id: productId }, data: { status: "ACTIVE", rejectReason: null } });
    const ownerId = await productOwnerId(product.sellerId, product.yardId);
    if (ownerId) await notify(ownerId, { type: "LISTING", title: "Listing approved", body: `"${product.title}" is now live.`, link: `/listing/${product.slug}` });
    await emitListingModeration(productId, "PUBLISHED").catch(() => {});
  } else if (action === "REJECT") {
    await prisma.product.update({ where: { id: productId }, data: { status: "REJECTED", rejectReason: reason || "Does not meet listing guidelines" } });
    const ownerId = await productOwnerId(product.sellerId, product.yardId);
    if (ownerId) await notify(ownerId, { type: "LISTING", title: "Listing rejected", body: `"${product.title}": ${reason || "Does not meet listing guidelines"}.`, link: "/dashboard/listings" });
    await emitListingModeration(productId, "REJECTED", reason).catch(() => {});
  } else if (action === "REMOVE") {
    await prisma.product.update({ where: { id: productId }, data: { status: "REJECTED", rejectReason: reason || "Removed by moderation" } });
    const ownerId = await productOwnerId(product.sellerId, product.yardId);
    if (ownerId) await notify(ownerId, { type: "LISTING", title: "Listing removed", body: `"${product.title}" was removed: ${reason || "policy violation"}.` });
    await emitListingModeration(productId, "NEEDS_CHANGES", reason || "Removed by moderation").catch(() => {});
  } else if (action === "FEATURE") {
    await prisma.product.update({ where: { id: productId }, data: { homepageFeaturedUntil: new Date(Date.now() + 7 * 24 * 3600_000) } });
  }

  await audit(admin.id, `listing.${action.toLowerCase()}`, "Product", productId, { reason });
  revalidatePath("/admin/listings");
  revalidatePath("/spare-parts");
  return { ok: true };
}

async function productOwnerId(sellerId: string | null, yardId: string | null): Promise<string | null> {
  if (sellerId) {
    const s = await prisma.sellerProfile.findUnique({ where: { id: sellerId }, select: { userId: true } });
    return s?.userId ?? null;
  }
  if (yardId) {
    const y = await prisma.breakingYardProfile.findUnique({ where: { id: yardId }, select: { userId: true } });
    return y?.userId ?? null;
  }
  return null;
}

// ---------- Parts requests / fleet requests ----------
export async function adminModerateRequestAction(requestId: string, action: "CLOSE" | "DELETE"): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("requests");
  if (action === "CLOSE") await prisma.partsRequest.update({ where: { id: requestId }, data: { status: "CLOSED" } });
  if (action === "DELETE") await prisma.partsRequest.delete({ where: { id: requestId } });
  await audit(admin.id, `request.${action.toLowerCase()}`, "PartsRequest", requestId);
  revalidatePath("/admin/requests");
  return { ok: true };
}

// ---------- Verification ----------
export async function adminVerificationDecisionAction(verificationId: string, decision: "APPROVE" | "REJECT" | "MORE_INFO", note?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("verification");
  const v = await prisma.businessVerification.findUnique({ where: { id: verificationId } });
  if (!v) return { ok: false, error: "Application not found" };

  const status: VerificationStatus = decision === "APPROVE" ? "VERIFIED" : decision === "REJECT" ? "REJECTED" : "PENDING";
  await prisma.businessVerification.update({
    where: { id: verificationId },
    data: { status, adminNote: note, decidedById: admin.id, decidedAt: new Date(), expiresAt: decision === "APPROVE" ? new Date(Date.now() + 365 * 24 * 3600_000) : null },
  });

  if (decision === "APPROVE") {
    const badgeType = v.badgeType;
    if (badgeType === "VERIFIED_SELLER") await prisma.sellerProfile.updateMany({ where: { userId: v.userId }, data: { isVerified: true } });
    if (badgeType === "VERIFIED_BREAKING_YARD") await prisma.breakingYardProfile.updateMany({ where: { userId: v.userId }, data: { isVerified: true } });
    if (badgeType === "VERIFIED_MECHANIC") await prisma.mechanicProfile.updateMany({ where: { userId: v.userId }, data: { isVerified: true } });
    if (badgeType === "VERIFIED_GARAGE") await prisma.garageProfile.updateMany({ where: { userId: v.userId }, data: { isVerified: true } });
  }

  await notify(v.userId, {
    type: "SYSTEM",
    title: decision === "APPROVE" ? "Verification approved" : decision === "REJECT" ? "Verification declined" : "Verification: more information needed",
    body: note || undefined,
    link: "/dashboard/verification",
  });
  const emailDecision = decision === "APPROVE" ? "APPROVED" : decision === "REJECT" ? "REJECTED" : "MORE_INFO";
  await emitVerificationDecision(v.userId, v.businessName, emailDecision, note).catch(() => {});
  await audit(admin.id, `verification.${decision.toLowerCase()}`, "BusinessVerification", verificationId, { note });
  revalidatePath("/admin/verification");
  return { ok: true };
}

// ---------- Payments ----------
export async function adminPaymentDecisionAction(paymentId: string, decision: "COMPLETE" | "FAIL", note?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  if (decision === "COMPLETE") {
    await completePayment(paymentId, admin.id);
  } else {
    await failPayment(paymentId, note);
  }
  await audit(admin.id, `payment.${decision.toLowerCase()}`, "Payment", paymentId, { note });
  revalidatePath("/admin/payments");
  return { ok: true };
}

export async function adminRefundPaymentAction(paymentId: string, amount: number, reason?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const result = await initiateRefund(paymentId, amount, admin.id, reason);
  if (!result.ok) return result;
  await audit(admin.id, "payment.refund", "Payment", paymentId, { amount, reason });
  revalidatePath("/admin/payments");
  return { ok: true };
}

// ---------- Monetization config ----------
export async function adminSavePlanAction(input: {
  id?: string; code: string; audience: string; name: string; priceMonthly: number; priceYearly?: number | null;
  activeListingLimit: number; leadCreditsPerMonth: number; analytics?: boolean; bulkUpload?: boolean;
  featuredEligible?: boolean; prioritySupport?: boolean; storefrontIncluded?: boolean;
  commissionDiscountPct?: number; description?: string; active?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("monetization");
  const data = {
    code: input.code.toUpperCase(), audience: input.audience as never, name: input.name,
    priceMonthly: input.priceMonthly, priceYearly: input.priceYearly ?? null,
    activeListingLimit: input.activeListingLimit, leadCreditsPerMonth: input.leadCreditsPerMonth,
    analytics: !!input.analytics, bulkUpload: !!input.bulkUpload, featuredEligible: !!input.featuredEligible,
    prioritySupport: !!input.prioritySupport, storefrontIncluded: !!input.storefrontIncluded,
    commissionDiscountPct: input.commissionDiscountPct ?? 0, description: input.description, active: input.active ?? true,
  };
  if (input.id) {
    await prisma.subscriptionPlan.update({ where: { id: input.id }, data });
  } else {
    await prisma.subscriptionPlan.create({ data });
  }
  await audit(admin.id, input.id ? "plan.update" : "plan.create", "SubscriptionPlan", input.id, { code: data.code, price: data.priceMonthly });
  revalidatePath("/admin/monetization");
  revalidatePath("/pricing");
  return { ok: true };
}

export async function adminSaveSettingAction(key: string, value: string, type?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("monetization");
  let parsed: unknown = value;
  if (type === "number") parsed = parseFloat(value);
  if (type === "boolean") parsed = value === "true" || value === "on";
  if (type === "json") {
    try { parsed = JSON.parse(value); } catch { return { ok: false, error: "Invalid JSON" }; }
  }
  await setSetting(key, parsed);
  await audit(admin.id, "setting.update", "PlatformSetting", key, { value: parsed });
  revalidatePath("/admin/monetization");
  return { ok: true };
}

export async function adminSavePromotionAction(input: { id?: string; code: string; name: string; price: number; durationDays: number; description?: string; active?: boolean }): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("monetization");
  const data = { code: input.code.toUpperCase(), name: input.name, price: input.price, durationDays: input.durationDays, description: input.description, active: input.active ?? true };
  if (input.id) await prisma.promotionProduct.update({ where: { id: input.id }, data });
  else await prisma.promotionProduct.create({ data });
  await audit(admin.id, input.id ? "promotion.update" : "promotion.create", "PromotionProduct", input.id, { code: data.code });
  revalidatePath("/admin/monetization");
  return { ok: true };
}

export async function adminSaveLeadPackageAction(input: { id?: string; name: string; credits: number; price: number; active?: boolean }): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("monetization");
  if (input.id) await prisma.leadPackage.update({ where: { id: input.id }, data: { name: input.name, credits: input.credits, price: input.price, active: input.active ?? true } });
  else await prisma.leadPackage.create({ data: { name: input.name, credits: input.credits, price: input.price, active: input.active ?? true } });
  await audit(admin.id, input.id ? "leadpackage.update" : "leadpackage.create", "LeadPackage", input.id, { credits: input.credits });
  revalidatePath("/admin/monetization");
  return { ok: true };
}

export async function adminGrantLeadCreditsAction(userId: string, credits: number, note?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("monetization");
  const { grantLeadCredits } = await import("@/lib/fulfil");
  await grantLeadCredits(userId, credits, "ADMIN_ADJUST", undefined, note);
  await notify(userId, { type: "PAYMENT", title: "Lead credits adjusted", body: `${credits > 0 ? "+" : ""}${credits} credits by admin. ${note || ""}` });
  await audit(admin.id, "leads.grant", "User", userId, { credits, note });
  return { ok: true };
}

// ---------- Advertising ----------
export async function adminCampaignDecisionAction(campaignId: string, decision: "APPROVE" | "REJECT" | "SUSPEND", reason?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("ads");
  const campaign = await prisma.adCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { ok: false, error: "Campaign not found" };
  const status: CampaignStatus = decision === "APPROVE" ? "ACTIVE" : decision === "REJECT" ? "REJECTED" : "PAUSED";
  await prisma.adCampaign.update({ where: { id: campaignId }, data: { status, approvedById: decision === "APPROVE" ? admin.id : campaign.approvedById, rejectReason: decision === "REJECT" ? reason : null } });
  await notify(campaign.advertiserId, {
    type: "PAYMENT",
    title: decision === "APPROVE" ? "Campaign approved" : decision === "REJECT" ? "Campaign rejected" : "Campaign paused",
    body: reason,
    link: "/dashboard/ads",
  });
  await audit(admin.id, `campaign.${decision.toLowerCase()}`, "AdCampaign", campaignId, { reason });
  revalidatePath("/admin/ads");
  return { ok: true };
}

export async function adminSavePlacementAction(input: {
  id?: string; code: string; name: string; priceWeekly: number; widthHint?: string; description?: string; active?: boolean;
  rotationMode?: string; rotationSeconds?: number; adsenseEnabled?: boolean; adsenseUnitId?: string; adsenseDevices?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("ads");
  const validModes = ["SEQUENTIAL", "RANDOM", "WEIGHTED", "PRIORITY"];
  const data = {
    code: input.code.toUpperCase(), name: input.name, priceWeekly: input.priceWeekly, widthHint: input.widthHint, description: input.description, active: input.active ?? true,
    // Rotation + AdSense (spec Part 15.2 / 15.8 / 15.9)
    ...(input.rotationMode && validModes.includes(input.rotationMode) ? { rotationMode: input.rotationMode } : {}),
    ...(typeof input.rotationSeconds === "number" ? { rotationSeconds: Math.min(60, Math.max(3, Math.round(input.rotationSeconds))) } : {}),
    ...(typeof input.adsenseEnabled === "boolean" ? { adsenseEnabled: input.adsenseEnabled } : {}),
    ...(input.adsenseUnitId !== undefined ? { adsenseUnitId: input.adsenseUnitId || null } : {}),
    ...(input.adsenseDevices !== undefined ? { adsenseDevices: input.adsenseDevices || null } : {}),
  };
  if (input.id) await prisma.adPlacement.update({ where: { id: input.id }, data });
  else await prisma.adPlacement.create({ data });
  await audit(admin.id, input.id ? "placement.update" : "placement.create", "AdPlacement", input.id, { code: data.code });
  revalidatePath("/admin/ads");
  revalidatePath("/pricing");
  return { ok: true };
}

/** Global AdSense configuration (Part 15.8) — separate from sold banners. */
export async function adminSaveAdsenseSettingsAction(input: { enabled: boolean; publisherId: string }): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("ads");
  const { setSetting, invalidateSettings } = await import("@/lib/settings");
  if (input.enabled && !/^(ca-pub-)?\d{10,25}$/.test(input.publisherId.replace(/^ca-/, ""))) {
    return { ok: false, error: "Enter a valid AdSense publisher ID (e.g. ca-pub-1234567890123456)" };
  }
  await setSetting("adsense.enabled", input.enabled);
  await setSetting("adsense.publisher_id", input.publisherId);
  invalidateSettings();
  await audit(admin.id, "adsense.settings.save", "PlatformSetting", "adsense", { enabled: input.enabled });
  revalidatePath("/admin/ads");
  return { ok: true };
}

// ---------- Taxonomy: categories / geography / vehicles ----------
export async function adminCreateCategoryAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("categories");
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim();
  const parentId = String(formData.get("parentId") || "") || null;
  const icon = String(formData.get("icon") || "").trim() || null;
  if (!name || !slug) return { error: "Name and slug are required" };
  const exists = await prisma.category.findUnique({ where: { slug } });
  if (exists) return { error: "A category with that slug already exists" };
  await prisma.category.create({ data: { name, slug, parentId, icon } });
  await audit(admin.id, "category.create", "Category", undefined, { name, slug });
  revalidatePath("/admin/taxonomy");
  revalidatePath("/spare-parts");
  return { ok: true };
}

export async function adminToggleCategoryAction(categoryId: string, active: boolean): Promise<{ ok: boolean }> {
  const admin = await requireAdminFor("categories");
  await prisma.category.update({ where: { id: categoryId }, data: { active } });
  await audit(admin.id, "category.toggle", "Category", categoryId, { active });
  revalidatePath("/admin/taxonomy");
  return { ok: true };
}

export async function adminCreateTownAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("geography");
  const name = String(formData.get("name") || "").trim();
  const districtId = String(formData.get("districtId") || "");
  const aliases = String(formData.get("aliases") || "").trim() || null;
  if (!name || !districtId) return { error: "Town name and district are required" };
  const district = await prisma.district.findUnique({ where: { id: districtId }, include: { province: true } });
  if (!district) return { error: "District not found" };
  const dupe = await prisma.town.findFirst({ where: { name, districtId } });
  if (dupe) return { error: "That town already exists in this district" };
  await prisma.town.create({
    data: { name, districtId, provinceId: district.provinceId, aliases, isMajor: true },
  });
  await audit(admin.id, "town.create", "Town", undefined, { name, district: district.name });
  revalidatePath("/admin/taxonomy");
  return { ok: true };
}

export async function adminCreateVehicleMakeAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("vehicles");
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim();
  const kind = String(formData.get("kind") || "car");
  if (!name || !slug) return { error: "Name and slug are required" };
  const dupe = await prisma.vehicleMake.findUnique({ where: { slug } });
  if (dupe) return { error: "A make with that slug already exists" };
  await prisma.vehicleMake.create({ data: { name, slug, kind } });
  await audit(admin.id, "vehicle.make.create", "VehicleMake", undefined, { name });
  revalidatePath("/admin/taxonomy");
  return { ok: true };
}

export async function adminCreateVehicleModelAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("vehicles");
  const name = String(formData.get("name") || "").trim();
  const makeId = String(formData.get("makeId") || "");
  const yearFrom = parseInt(String(formData.get("yearFrom") || ""), 10) || null;
  const yearTo = parseInt(String(formData.get("yearTo") || ""), 10) || null;
  const bodyType = String(formData.get("bodyType") || "").trim() || null;
  if (!name || !makeId) return { error: "Model name and make are required" };
  const make = await prisma.vehicleMake.findUnique({ where: { id: makeId } });
  if (!make) return { error: "Make not found" };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await prisma.vehicleModel.create({ data: { name, makeId, slug, yearFrom, yearTo, bodyType } });
  await audit(admin.id, "vehicle.model.create", "VehicleModel", undefined, { name, make: make.name });
  revalidatePath("/admin/taxonomy");
  return { ok: true };
}

// ---------- Reviews & reports ----------
export async function adminReviewDecisionAction(reviewId: string, action: "HIDE" | "PUBLISH" | "DELETE"): Promise<{ ok: boolean }> {
  const admin = await requireAdminFor("reviews");
  if (action === "DELETE") await prisma.review.delete({ where: { id: reviewId } });
  else await prisma.review.update({ where: { id: reviewId }, data: { status: action === "HIDE" ? "HIDDEN" : "PUBLISHED" } });
  await audit(admin.id, `review.${action.toLowerCase()}`, "Review", reviewId);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function adminReportDecisionAction(reportId: string, action: "RESOLVE" | "DISMISS", note?: string): Promise<{ ok: boolean }> {
  const admin = await requireAdminFor("reports");
  await prisma.report.update({
    where: { id: reportId },
    data: { status: action === "RESOLVE" ? "RESOLVED" : "DISMISSED", resolutionNote: note, handledById: admin.id },
  });
  await audit(admin.id, `report.${action.toLowerCase()}`, "Report", reportId, { note });
  revalidatePath("/admin/reports");
  return { ok: true };
}

// ---------- CMS ----------
export async function adminSaveCmsPageAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("cms");
  const pageId = String(formData.get("pageId") || "");
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "");
  if (!pageId || !title) return { error: "Missing page or title" };
  await prisma.cmsPage.update({
    where: { id: pageId },
    data: { title, body, updatedById: admin.id },
  });
  await audit(admin.id, "cms.page.update", "CmsPage", pageId, { title });
  revalidatePath("/admin/cms");
  revalidatePath(`/p/${String(formData.get("slug") || "")}`);
  return { ok: true };
}

export async function adminSaveArticleAction(
  _prev: { ok?: boolean; error?: string } | null,
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const admin = await requireAdminFor("cms");
  const id = String(formData.get("articleId") || "") || undefined;
  const slug = String(formData.get("slug") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const excerpt = String(formData.get("excerpt") || "").trim() || null;
  const body = String(formData.get("body") || "").trim();
  const status = String(formData.get("status") || "DRAFT");
  if (!slug || !title || !body) return { error: "Title, slug and body are required" };
  if (id) {
    await prisma.blogArticle.update({
      where: { id },
      data: { title, slug, excerpt, body, status: status as never },
    });
  } else {
    await prisma.blogArticle.create({
      data: { slug, title, excerpt, body, status: status as never, authorId: admin.id, publishedAt: status === "PUBLISHED" ? new Date() : null },
    });
  }
  await audit(admin.id, id ? "cms.article.update" : "cms.article.create", "BlogArticle", id, { title });
  revalidatePath("/admin/cms");
  revalidatePath("/blog");
  return { ok: true };
}

export async function adminToggleHomeSectionAction(sectionId: string, enabled: boolean): Promise<{ ok: boolean }> {
  const admin = await requireAdminFor("cms");
  await prisma.homeSection.update({ where: { id: sectionId }, data: { enabled } });
  await audit(admin.id, "cms.section.toggle", "HomeSection", sectionId, { enabled });
  revalidatePath("/admin/cms");
  revalidatePath("/");
  return { ok: true };
}

// ---------- Setup (super admin bootstrap) ----------
export async function setupSuperAdminAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const token = String(formData.get("token") || "");
  const expected = process.env.SETUP_TOKEN;
  if (!expected) return { error: "Setup is disabled: SETUP_TOKEN is not configured in the environment." };
  if (token !== expected) return { error: "Invalid setup token" };

  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");
  if (!name || !email || password.length < 10) {
    return { error: "Name, email and a password of at least 10 characters are required" };
  }

  // Demo accounts (isDemo) never block production bootstrap — the packaged
  // demo super-admin must not lock out the real /admin/setup flow.
  const existingAdmin = await prisma.user.findFirst({ where: { role: "ADMIN", adminRole: "SUPER_ADMIN", isDemo: false } });
  if (existingAdmin) return { error: "A super-administrator already exists. Log in instead." };

  const dupe = await prisma.user.findUnique({ where: { email } });
  if (dupe) return { error: "An account with this email already exists" };

  const admin = await prisma.user.create({
    data: {
      email, name, passwordHash: await hashPassword(password), role: "ADMIN", adminRole: "SUPER_ADMIN",
      emailVerified: true, accountStatus: "ACTIVE",
    },
  });
  await audit(admin.id, "admin.setup", "User", admin.id, { email });
  return { ok: true };
}
