"use server";

import { revalidatePath } from "next/cache";
import { requireUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notify } from "@/lib/notify";
import { normaliseZmPhone } from "@/lib/phone";
import { emitPasswordChanged, emitPhoneChanged } from "@/lib/email/events";

// ---------------- Profile updates ----------------

/**
 * Parse an uploaded media URL (business logo / profile photo) from a form
 * field. Tri-state so the same form can set, clear or leave the value:
 *   - field absent          -> { set: false }  (keep what is stored)
 *   - field present, empty  -> { set: true, value: null } (explicit Remove)
 *   - field present, value  -> validated /uploads/... or https:// path
 * Only paths produced by the platform's own upload endpoint (or an https
 * URL) are accepted, so a form can never inject arbitrary values.
 */
function mediaUrlFromForm(v: FormDataEntryValue | null): { set: boolean; value: string | null; error?: string } {
  if (v === null) return { set: false, value: null };
  const s = String(v).trim();
  if (!s) return { set: true, value: null };
  if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(s)) return { set: true, value: s };
  if (/^https:\/\/[^\s]+$/i.test(s)) return { set: true, value: s.slice(0, 300) };
  return { set: false, value: null, error: "Logo must be an uploaded image (JPG, PNG or WebP)" };
}

export async function updateAccountAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireUser();
  const name = String(formData.get("name") || "").trim();
  const phoneRaw = String(formData.get("phone") || "").trim();
  // Blank field keeps the existing number (avoids accidental wipes).
  const phone = phoneRaw ? normaliseZmPhone(phoneRaw) : user.phone;
  if (phoneRaw && !phone) return { error: "Enter a valid Zambian mobile number (e.g. 0977123456)" };
  const townId = String(formData.get("townId") || "") || null;
  const about = String(formData.get("about") || "").trim() || null;

  if (!name) return { error: "Name is required" };
  if (phone) {
    const taken = await prisma.user.findFirst({ where: { phone, id: { not: user.id } } });
    if (taken) return { error: "That phone number is used by another account" };
  }
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  const phoneChanged = phone && phone !== user.phone;
  const avatar = mediaUrlFromForm(formData.get("avatarUrl"));
  if (avatar.error) return { error: avatar.error };
  await prisma.user.update({
    where: { id: user.id },
    data: {
      name, phone, townId: town?.id, provinceId: town?.provinceId, about,
      ...(avatar.set ? { avatarUrl: avatar.value } : {}),
    },
  });
  if (phoneChanged && phone) await emitPhoneChanged(user.id, phone);
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

export async function updatePasswordAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireUser();
  const { verifyPassword, hashPassword } = await import("@/lib/auth");
  const current = String(formData.get("current") || "");
  const next = String(formData.get("password") || "");
  if (!(await verifyPassword(current, user.passwordHash))) return { error: "Current password is incorrect" };
  if (next.length < 8) return { error: "New password must be at least 8 characters" };
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next), tokenVersion: { increment: 1 } },
  });
  // Re-issue this device's session against the new token version (all other
  // sessions are now invalid — spec Part 21 secure session handling).
  const { createSession } = await import("@/lib/auth");
  await createSession({ uid: user.id, role: user.role, admin: user.adminRole, v: updated.tokenVersion });
  await emitPasswordChanged(user.id);
  return { ok: true };
}

// Business profile updates per role
export async function updateSellerProfileAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["SELLER"]);
  const profile = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { error: "Profile missing" };
  const businessName = String(formData.get("businessName") || "").trim();
  if (!businessName) return { error: "Business name is required" };
  const kind = String(formData.get("kind") || profile.kind) as "INDIVIDUAL" | "SHOP" | "DEALER";
  const townId = String(formData.get("townId") || "") || profile.townId;
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  const logo = mediaUrlFromForm(formData.get("logoUrl"));
  if (logo.error) return { error: logo.error };
  await prisma.sellerProfile.update({
    where: { id: profile.id },
    data: {
      businessName, kind,
      description: String(formData.get("description") || "").trim() || null,
      phone: String(formData.get("phone") || "").trim() || null,
      whatsapp: String(formData.get("whatsapp") || "").trim() || null,
      website: String(formData.get("website") || "").trim() || null,
      addressText: String(formData.get("addressText") || "").trim() || null,
      openingHours: String(formData.get("openingHours") || "").trim() || null,
      ...(logo.set ? { logoUrl: logo.value } : {}),
      townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId,
    },
  });
  revalidatePath("/dashboard/settings");
  revalidatePath(`/store/${profile.slug}`);
  return { ok: true };
}

export async function updateYardProfileAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["BREAKING_YARD"]);
  const profile = await prisma.breakingYardProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { error: "Profile missing" };
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Yard name is required" };
  const townId = String(formData.get("townId") || "") || profile.townId;
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  const logo = mediaUrlFromForm(formData.get("logoUrl"));
  if (logo.error) return { error: logo.error };
  await prisma.breakingYardProfile.update({
    where: { id: profile.id },
    data: {
      name,
      description: String(formData.get("description") || "").trim() || null,
      phone: String(formData.get("phone") || "").trim() || null,
      whatsapp: String(formData.get("whatsapp") || "").trim() || null,
      addressText: String(formData.get("addressText") || "").trim() || null,
      openingHours: String(formData.get("openingHours") || "").trim() || null,
      ...(logo.set ? { logoUrl: logo.value } : {}),
      townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId,
    },
  });
  revalidatePath("/dashboard/settings");
  revalidatePath(`/breaking-yards/${profile.slug}`);
  return { ok: true };
}

export async function updateMechanicProfileAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["MECHANIC"]);
  const profile = await prisma.mechanicProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { error: "Profile missing" };
  const displayName = String(formData.get("displayName") || "").trim();
  if (!displayName) return { error: "Display name is required" };
  const specialties = formData.getAll("specialties").map(String).filter(Boolean);
  const qualifications = String(formData.get("qualifications") || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const townId = String(formData.get("townId") || "") || profile.townId;
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  // Mechanics have no separate logo column - the logo/photo is stored on the
  // account (user.avatarUrl), which the dashboard and directory pages display
  // next to the display name.
  const logo = mediaUrlFromForm(formData.get("logoUrl"));
  if (logo.error) return { error: logo.error };
  if (logo.set) {
    await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: logo.value } });
  }
  await prisma.mechanicProfile.update({
    where: { id: profile.id },
    data: {
      displayName,
      bio: String(formData.get("bio") || "").trim() || null,
      specialties: specialties.length ? JSON.stringify(specialties) : null,
      qualifications: qualifications.length ? JSON.stringify(qualifications) : null,
      yearsExperience: parseInt(String(formData.get("yearsExperience") || "0"), 10) || 0,
      mobileService: formData.get("mobileService") === "on",
      serviceRadiusKm: parseInt(String(formData.get("serviceRadiusKm") || "15"), 10) || 15,
      hourlyRate: parseFloat(String(formData.get("hourlyRate") || "")) || null,
      townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId,
    },
  });
  revalidatePath("/dashboard/settings");
  revalidatePath(`/mechanics/${profile.slug}`);
  return { ok: true };
}

export async function updateGarageProfileAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["GARAGE"]);
  const profile = await prisma.garageProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { error: "Profile missing" };
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Garage name is required" };
  const townId = String(formData.get("townId") || "") || profile.townId;
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  const logo = mediaUrlFromForm(formData.get("logoUrl"));
  if (logo.error) return { error: logo.error };
  await prisma.garageProfile.update({
    where: { id: profile.id },
    data: {
      name,
      description: String(formData.get("description") || "").trim() || null,
      phone: String(formData.get("phone") || "").trim() || null,
      whatsapp: String(formData.get("whatsapp") || "").trim() || null,
      addressText: String(formData.get("addressText") || "").trim() || null,
      openingHours: String(formData.get("openingHours") || "").trim() || null,
      staffCount: parseInt(String(formData.get("staffCount") || ""), 10) || null,
      ...(logo.set ? { logoUrl: logo.value } : {}),
      townId: town?.id, provinceId: town?.provinceId, districtId: town?.districtId,
    },
  });
  revalidatePath("/dashboard/settings");
  revalidatePath(`/garages/${profile.slug}`);
  return { ok: true };
}

export async function updateFleetProfileAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["FLEET"]);
  const profile = await prisma.fleetProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return { error: "Profile missing" };
  const companyName = String(formData.get("companyName") || "").trim();
  if (!companyName) return { error: "Company name is required" };
  const vehicleTypes = formData.getAll("vehicleTypes").map(String).filter(Boolean);
  // Fleet logos are stored on the account (user.avatarUrl) - shown next to
  // the company name across the fleet dashboard and request cards.
  const logo = mediaUrlFromForm(formData.get("logoUrl"));
  if (logo.error) return { error: logo.error };
  if (logo.set) {
    await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: logo.value } });
  }
  await prisma.fleetProfile.update({
    where: { id: profile.id },
    data: {
      companyName,
      industry: String(formData.get("industry") || "").trim() || null,
      fleetSize: parseInt(String(formData.get("fleetSize") || ""), 10) || null,
      vehicleTypes: vehicleTypes.length ? JSON.stringify(vehicleTypes) : null,
      contactPhone: String(formData.get("contactPhone") || "").trim() || null,
      addressText: String(formData.get("addressText") || "").trim() || null,
      townId: String(formData.get("townId") || "") || profile.townId,
    },
  });
  revalidatePath("/dashboard/settings");
  return { ok: true };
}

// ---------------- Advertiser campaigns ----------------
export async function createCampaignAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { error: "Please log in" };
  }
  const placementId = String(formData.get("placementId") || "");
  const name = String(formData.get("name") || "").trim();
  const imageUrl = String(formData.get("imageUrl") || "").trim();
  const linkUrl = String(formData.get("linkUrl") || "").trim();
  const htmlSnippetRaw = String(formData.get("htmlSnippet") || "").trim() || null;
  // SECURITY: advertiser HTML is sanitised server-side before storage.
  const { sanitizeAdHtml } = await import("@/lib/sanitize");
  const htmlSnippet = htmlSnippetRaw ? sanitizeAdHtml(htmlSnippetRaw) : null;
  const weeks = Math.max(1, parseInt(String(formData.get("weeks") || "1"), 10) || 1);
  const method = String(formData.get("method") || "MANUAL");

  const placement = await prisma.adPlacement.findUnique({ where: { id: placementId } });
  if (!placement || !placement.active) return { error: "Placement not available" };
  if (!name) return { error: "Campaign name is required" };
  if (!imageUrl && !htmlSnippet) return { error: "Provide a banner image URL or an HTML snippet" };
  // Hosted URLs or on-platform upload paths are both accepted.
  if (imageUrl && !/^https?:\/\//.test(imageUrl) && !/^\/uploads\/[A-Za-z0-9._-]+$/.test(imageUrl)) {
    return { error: "Image URL must be a hosted http(s) URL or an on-platform upload" };
  }
  if (linkUrl && !/^https?:\/\//.test(linkUrl)) return { error: "Link URL must start with http(s)://" };

  const budget = placement.priceWeekly * weeks;
  const { initiatePayment } = await import("@/lib/payments");
  const campaign = await prisma.adCampaign.create({
    data: {
      advertiserId: user.id,
      placementId,
      name,
      imageUrl: imageUrl || null,
      linkUrl: linkUrl || null,
      htmlSnippet,
      devices: (String(formData.get("devices") || "").trim() || null),
      status: "DRAFT",
      startAt: new Date(),
      endAt: new Date(Date.now() + weeks * 7 * 24 * 3600_000),
      budget,
    },
  });

  const res = await initiatePayment({
    userId: user.id,
    purpose: "ADVERTISING",
    amount: budget,
    method: method as never,
    idempotencyKey: `ad:${campaign.id}`,
    meta: { campaignId: campaign.id },
  });
  if (!res.ok) {
    await prisma.adCampaign.delete({ where: { id: campaign.id } });
    return { error: res.error };
  }

  await notify(user.id, {
    type: "PAYMENT",
    title: "Campaign created",
    body: `Pay ${budget} K using reference ${res.paymentRef}. Your campaign goes live after payment verification and content review.`,
    link: "/dashboard/ads",
  });
  revalidatePath("/dashboard/ads");
  return { ok: true };
}

// ---------------- Fleet: bulk requests ----------------
export async function createFleetRequestAction(
  _prev: { error?: string; ok?: boolean; ref?: string } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireRole(["FLEET"]);
  } catch {
    return { error: "Only fleet company accounts can post fleet requests" };
  }
  const { requestRef } = await import("@/lib/money");
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const urgency = String(formData.get("urgency") || "NORMAL");
  const townId = String(formData.get("townId") || "") || null;
  const budgetMax = parseFloat(String(formData.get("budgetMax") || "")) || null;

  if (title.length < 6) return { error: "Summarise the request in the title (at least 6 characters)" };
  if (description.length < 15) return { error: "Describe what you need (at least 15 characters)" };
  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;
  const fleet = user.fleetProfile;

  const request = await prisma.partsRequest.create({
    data: {
      ref: requestRef(),
      buyerId: user.id,
      type: "FLEET",
      title, description,
      urgency: urgency as never,
      budgetMax,
      provinceId: town?.provinceId, districtId: town?.districtId, townId: town?.id,
      companyName: fleet?.companyName,
      fleetSize: fleet?.fleetSize,
      vehicleTypes: fleet?.vehicleTypes,
      contactPref: "MESSAGE",
      closesAt: new Date(Date.now() + (urgency === "URGENT" ? 7 : 21) * 24 * 3600_000),
    },
  });
  revalidatePath("/dashboard/fleet");
  return { ok: true, ref: request.ref };
}

export async function fleetRequestAction(requestId: string, action: "CLOSE" | "FULFIL"): Promise<{ ok: boolean }> {
  const user = await requireRole(["FLEET"]);
  await prisma.partsRequest.updateMany({
    where: { id: requestId, buyerId: user.id, type: "FLEET" },
    data: { status: action === "CLOSE" ? "CLOSED" : "FULFILLED" },
  });
  revalidatePath("/dashboard/fleet");
  return { ok: true };
}
