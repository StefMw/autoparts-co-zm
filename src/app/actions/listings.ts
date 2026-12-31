"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { emitListingSubmitted, emitListingSold, emitListingRenewed } from "@/lib/email/events";
import { listingUsage } from "@/lib/subscriptions";
import { notify } from "@/lib/notify";
import type { Prisma, ProductCondition, PartOrigin, PriceType, SellerKind } from "@prisma/client";
import crypto from "crypto";

const ALLOWED_CONDITIONS: ProductCondition[] = ["BRAND_NEW", "USED", "REFURBISHED", "RECONDITIONED", "DAMAGED_PARTS"];
const ALLOWED_ORIGINS: PartOrigin[] = ["GENUINE_OEM", "AFTERMARKET", "EITHER"];
const ALLOWED_PRICE_TYPES: PriceType[] = ["FIXED", "NEGOTIABLE", "OFFER"];

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

interface ListingInput {
  title: string;
  description: string;
  price: number;
  priceType: PriceType;
  condition: ProductCondition;
  partOrigin: PartOrigin;
  brand?: string | null;
  partNumber?: string | null;
  oemNumber?: string | null;
  altPartNumbers?: string | null;
  stockQty: number;
  deliveryAvailable: boolean;
  collectionAvailable: boolean;
  deliveryNote?: string | null;
  categoryId: string;
  makeId?: string | null;
  modelId?: string | null;
  engineId?: string | null;
  yearFrom?: number | null;
  yearTo?: number | null;
  townId?: string | null;
  areaText?: string | null;
  images: string[];
  donorPartId?: string | null;
}

function parseListingForm(formData: FormData): { input?: ListingInput; error?: string } {
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const price = parseFloat(String(formData.get("price") || ""));
  const priceType = (String(formData.get("priceType") || "NEGOTIABLE") as PriceType);
  const condition = (String(formData.get("condition") || "") as ProductCondition);
  const partOrigin = (String(formData.get("partOrigin") || "EITHER") as PartOrigin);
  // The form posts the parent select as parentCategoryTmp and the (optional)
  // subcategory as categoryId — fall back to the parent for top-level listings.
  const parentCategoryId = String(formData.get("parentCategoryTmp") || "");
  const categoryId = String(formData.get("categoryId") || "") || parentCategoryId;

  const makeId = String(formData.get("makeId") || "") || null;
  const modelId = String(formData.get("modelId") || "") || null;
  const engineId = String(formData.get("engineId") || "") || null;
  const yearFromRaw = String(formData.get("yearFrom") || "").trim();
  const yearToRaw = String(formData.get("yearTo") || "").trim();
  const yearFrom = yearFromRaw ? parseInt(yearFromRaw, 10) : null;
  const yearTo = yearToRaw ? parseInt(yearToRaw, 10) : null;
  const townId = String(formData.get("townId") || "") || null;
  const images = formData.getAll("images").map(String).filter(Boolean);
  // Only image URLs produced by our own upload pipeline or seeded demo assets
  // are accepted — arbitrary client URLs are rejected (spec Part 21).
  const safeImages = images.filter((u) => /^\/(uploads|demo)\/[A-Za-z0-9._/-]+$/.test(u));
  if (safeImages.length !== images.length) return { error: "One or more photos were rejected. Please upload images directly." };

  if (title.length < 8) return { error: "Title must be at least 8 characters - include the part name and vehicle." };
  if (description.length < 20) return { error: "Description must be at least 20 characters." };
  if (!price || price <= 0) return { error: "Enter a valid price in Kwacha." };
  if (!ALLOWED_PRICE_TYPES.includes(priceType)) return { error: "Invalid price type" };
  if (!ALLOWED_CONDITIONS.includes(condition)) return { error: "Select a product condition" };
  if (!ALLOWED_ORIGINS.includes(partOrigin)) return { error: "Invalid part origin" };
  if (!categoryId) return { error: "Select a category" };
  if (images.length === 0) return { error: "Add at least one photo of the part." };

  return {
    input: {
      title, description, price, priceType, condition, partOrigin,
      brand: String(formData.get("brand") || "").trim() || null,
      partNumber: String(formData.get("partNumber") || "").trim() || null,
      oemNumber: String(formData.get("oemNumber") || "").trim() || null,
      altPartNumbers: String(formData.get("altPartNumbers") || "").trim() || null,
      stockQty: Math.max(1, parseInt(String(formData.get("stockQty") || "1"), 10) || 1),
      deliveryAvailable: formData.get("deliveryAvailable") === "on",
      collectionAvailable: formData.get("collectionAvailable") !== null ? formData.get("collectionAvailable") === "on" : true,
      deliveryNote: String(formData.get("deliveryNote") || "").trim() || null,
      categoryId, makeId, modelId, engineId,
      yearFrom: yearOrNull(yearFrom),
      yearTo: yearOrNull(yearTo),
      townId,
      areaText: String(formData.get("areaText") || "").trim() || null,
      images: safeImages.slice(0, 8),
      donorPartId: String(formData.get("donorPartId") || "") || null,
    },
  };
}

async function validateCategory(categoryId: string): Promise<string | null> {
  if (!categoryId) return "Select a category";
  const cat = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true, active: true } });
  return !cat || !cat.active ? "Select a valid category" : null;
}

function yearOrNull(v: number | null | undefined): number | null {
  return v && Number.isFinite(v) && v >= 1950 && v <= 2100 ? v : null;
}

// ---------------- Create listing ----------------
export async function createListingAction(_prev: { error?: string; ok?: boolean; productId?: string } | null, formData: FormData) {
  let user;
  try {
    user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  } catch (e) {
    if ((e as Error).message === "FORBIDDEN") return { error: "Only seller and breaking-yard accounts can create listings. Register as a seller first." };
    return { error: "Please log in" };
  }

  const parsed = parseListingForm(formData);
  if (parsed.error || !parsed.input) return { error: parsed.error };
  const input = parsed.input;
  const catErr = await validateCategory(input.categoryId);
  if (catErr) return { error: catErr };

  const usage = await listingUsage(user.id);
  if (!usage.canCreate) {
    return {
      error: `Listing limit reached: your plan allows ${usage.limit} active listings. Upgrade your plan or free up a listing to continue.`,
    };
  }

  const profile = user.role === "BREAKING_YARD" ? user.yardProfile : user.sellerProfile;
  if (!profile) return { error: "Profile missing. Contact support." };

  const town = input.townId ? await prisma.town.findUnique({ where: { id: input.townId } }) : null;
  const durationDays = 30; // default; admin-configurable setting
  const expiresAt = new Date(Date.now() + durationDays * 24 * 3600_000);

  const product = await prisma.product.create({
    data: {
      slug: `${slugify(input.title)}-${crypto.randomBytes(3).toString("hex")}`,
      title: input.title,
      description: input.description,
      price: input.price,
      priceType: input.priceType,
      condition: input.condition,
      partOrigin: input.partOrigin,
      brand: input.brand,
      partNumber: input.partNumber,
      oemNumber: input.oemNumber,
      altPartNumbers: input.altPartNumbers,
      stockQty: input.stockQty,
      deliveryAvailable: input.deliveryAvailable,
      collectionAvailable: input.collectionAvailable,
      deliveryNote: input.deliveryNote,
      categoryId: input.categoryId,
      sellerId: user.role === "SELLER" ? profile.id : null,
      yardId: user.role === "BREAKING_YARD" ? profile.id : null,
      sellerKind: user.role === "SELLER" ? (profile as { kind: SellerKind }).kind : "INDIVIDUAL",
      donorPartId: input.donorPartId,
      makeId: input.makeId, modelId: input.modelId, engineId: input.engineId,
      yearFrom: input.yearFrom, yearTo: input.yearTo,
      provinceId: town?.provinceId, districtId: town?.districtId, townId: town?.id,
      areaText: input.areaText,
      status: "ACTIVE", // trusted sellers post live; admin moderation available
      expiresAt,
      images: { create: input.images.map((url, i) => ({ url, alt: input.title, sortOrder: i })) },
    },
  });

  // Mark the donor part as published/listed so yard inventory stays in sync.
  // SECURITY: the donor part must belong to the caller's own yard (or admin).
  if (input.donorPartId) {
    if (user.role === "ADMIN") {
      await prisma.donorVehiclePart.update({ where: { id: input.donorPartId }, data: { productId: product.id } }).catch(() => {});
    } else {
      const part = await prisma.donorVehiclePart.findUnique({ where: { id: input.donorPartId }, include: { donorVehicle: true } });
      if (part && user.yardProfile && part.donorVehicle.yardId === user.yardProfile.id && part.status !== "SOLD") {
        await prisma.donorVehiclePart.update({ where: { id: part.id }, data: { productId: product.id } });
      }
    }
  }

  await emitListingSubmitted(product.id).catch(() => {});
  revalidatePath("/dashboard/listings");
  revalidatePath("/spare-parts");
  return { ok: true, productId: product.id };
}

// ---------------- Update listing ----------------
export async function updateListingAction(_prev: { error?: string; ok?: boolean } | null, formData: FormData) {
  let user;
  try {
    user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  } catch {
    return { error: "Please log in" };
  }
  const productId = String(formData.get("productId") || "");
  const parsed = parseListingForm(formData);
  if (parsed.error || !parsed.input) return { error: parsed.error };
  const input = parsed.input;
  const catErr = await validateCategory(input.categoryId);
  if (catErr) return { error: catErr };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "Listing not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { error: "You can only edit your own listings" };
  }

  const town = input.townId ? await prisma.town.findUnique({ where: { id: input.townId } }) : null;

  await prisma.product.update({
    where: { id: product.id },
    data: {
      title: input.title,
      description: input.description,
      price: input.price,
      priceType: input.priceType,
      condition: input.condition,
      partOrigin: input.partOrigin,
      brand: input.brand,
      partNumber: input.partNumber,
      oemNumber: input.oemNumber,
      altPartNumbers: input.altPartNumbers,
      stockQty: input.stockQty,
      deliveryAvailable: input.deliveryAvailable,
      collectionAvailable: input.collectionAvailable,
      deliveryNote: input.deliveryNote,
      categoryId: input.categoryId,
      makeId: input.makeId, modelId: input.modelId, engineId: input.engineId,
      yearFrom: input.yearFrom, yearTo: input.yearTo,
      provinceId: town?.provinceId, districtId: town?.districtId, townId: town?.id,
      areaText: input.areaText,
    },
  });

  if (input.images.length) {
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: input.images.map((url, i) => ({ productId: product.id, url, alt: input.title, sortOrder: i })),
    });
  }

  revalidatePath("/dashboard/listings");
  revalidatePath(`/listing/${product.slug}`);
  return { ok: true };
}

// ---------------- Status transitions ----------------
export async function setListingStatusAction(productId: string, status: "ACTIVE" | "PAUSED" | "SOLD"): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, error: "Not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  if (status === "ACTIVE") {
    const usage = await listingUsage(user.id);
    if (!usage.canCreate) return { ok: false, error: `Plan limit reached (${usage.limit} active listings). Pause another listing or upgrade.` };
  }
  await prisma.product.update({ where: { id: productId }, data: { status } });
  if (status === "SOLD") await emitListingSold(productId).catch(() => {});
  revalidatePath("/dashboard/listings");
  revalidatePath("/spare-parts");
  return { ok: true };
}

export async function renewListingAction(productId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, error: "Not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  // Renewing an expired listing re-activates it — enforce the plan limit too.
  if (product.status === "EXPIRED") {
    const usage = await listingUsage(user.id);
    if (!usage.canCreate) return { ok: false, error: `Plan limit reached (${usage.limit} active listings). Pause another listing or upgrade.` };
  }
  const expiresAt = new Date(Date.now() + 30 * 24 * 3600_000);
  await prisma.product.update({
    where: { id: productId },
    data: { expiresAt, status: product.status === "EXPIRED" ? "ACTIVE" : product.status },
  });
  await emitListingRenewed(productId).catch(() => {});
  revalidatePath("/dashboard/listings");
  return { ok: true };
}

export async function deleteListingAction(productId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { ok: false, error: "Not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  if (product.donorPartId) {
    await prisma.donorVehiclePart.update({ where: { id: product.donorPartId }, data: { productId: null } }).catch(() => {});
  }
  await prisma.product.delete({ where: { id: productId } });
  revalidatePath("/dashboard/listings");
  revalidatePath("/spare-parts");
  return { ok: true };
}

export async function duplicateListingAction(productId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { images: true } });
  if (!product) return { ok: false, error: "Not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && product.sellerId !== profileId && product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  const usage = await listingUsage(user.id);
  if (!usage.canCreate) return { ok: false, error: `Plan limit reached (${usage.limit} active listings).` };

  await prisma.product.create({
    data: {
      slug: `${slugify(product.title)}-${crypto.randomBytes(3).toString("hex")}`,
      title: product.title,
      description: product.description,
      price: product.price,
      priceType: product.priceType,
      condition: product.condition,
      partOrigin: product.partOrigin,
      brand: product.brand,
      partNumber: product.partNumber,
      oemNumber: product.oemNumber,
      altPartNumbers: product.altPartNumbers,
      stockQty: product.stockQty,
      deliveryAvailable: product.deliveryAvailable,
      collectionAvailable: product.collectionAvailable,
      deliveryNote: product.deliveryNote,
      categoryId: product.categoryId,
      sellerId: product.sellerId,
      yardId: product.yardId,
      sellerKind: product.sellerKind,
      makeId: product.makeId, modelId: product.modelId, engineId: product.engineId,
      yearFrom: product.yearFrom, yearTo: product.yearTo,
      provinceId: product.provinceId, districtId: product.districtId, townId: product.townId,
      areaText: product.areaText,
      status: "PAUSED",
      expiresAt: new Date(Date.now() + 30 * 24 * 3600_000),
      images: { create: product.images.map((img) => ({ url: img.url, alt: img.alt, sortOrder: img.sortOrder })) },
    },
  });
  revalidatePath("/dashboard/listings");
  return { ok: true };
}

// ---------------- Offers ----------------
export async function respondOfferFromDashboardAction(offerId: string, action: "ACCEPT" | "REJECT" | "COUNTER", counterAmount?: number): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["SELLER", "BREAKING_YARD", "ADMIN"]);
  const offer = await prisma.offer.findUnique({ where: { id: offerId }, include: { product: true } });
  if (!offer) return { ok: false, error: "Offer not found" };
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id : user.sellerProfile?.id;
  if (user.role !== "ADMIN" && offer.product.sellerId !== profileId && offer.product.yardId !== profileId) {
    return { ok: false, error: "Not your listing" };
  }
  if (offer.status !== "PENDING") return { ok: false, error: "Offer already handled" };

  const data: Prisma.OfferUpdateInput = {};
  if (action === "ACCEPT") data.status = "ACCEPTED";
  if (action === "REJECT") data.status = "REJECTED";
  if (action === "COUNTER") {
    if (!counterAmount || counterAmount <= 0) return { ok: false, error: "Enter a counter amount" };
    data.status = "COUNTERED";
    data.counterAmount = counterAmount;
  }
  await prisma.offer.update({ where: { id: offerId }, data });

  const product = offer.product;
  if (action === "ACCEPT") {
    await prisma.product.update({ where: { id: product.id }, data: { status: "SOLD", stockQty: Math.max(0, product.stockQty - 1) } });
  }
  revalidatePath("/dashboard/offers");
  revalidatePath("/spare-parts");
  return { ok: true };
}
