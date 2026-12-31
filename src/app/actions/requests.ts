"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { requestRef } from "@/lib/money";
import { spendLeadCredit, leadBalance } from "@/lib/fulfil";
import { notify, notifyMany } from "@/lib/notify";
import { emitRequestSubmitted, emitRequestDistributed, emitQuotationToSeller, emitQuotationReceived } from "@/lib/email/events";
import type { RequestType, RequestUrgency, QuotationStatus, PartState, PartOrigin } from "@prisma/client";

// ---------------- Buyer: submit a parts request ----------------
export async function submitPartsRequestAction(
  _prev: { error?: string; ok?: boolean; ref?: string } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { error: "Please log in to submit a parts request. Registration is free." };
  }

  const type = (String(formData.get("type") || "PART") as RequestType) || "PART";
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const categoryId = String(formData.get("categoryId") || "") || null;
  const makeId = String(formData.get("makeId") || "") || null;
  const modelId = String(formData.get("modelId") || "") || null;
  const engineId = String(formData.get("engineId") || "") || null;
  const yearRaw = String(formData.get("year") || "").trim();
  const year = yearRaw ? parseInt(yearRaw, 10) : null;
  const partNumber = String(formData.get("partNumber") || "").trim() || null;
  const budgetMin = parseFloat(String(formData.get("budgetMin") || "")) || null;
  const budgetMax = parseFloat(String(formData.get("budgetMax") || "")) || null;
  const urgency = (String(formData.get("urgency") || "NORMAL") as RequestUrgency) || "NORMAL";
  const townId = String(formData.get("townId") || "") || null;
  const contactPref = String(formData.get("contactPref") || "MESSAGE") || "MESSAGE";
  const photos = formData.getAll("photos").map(String).filter(Boolean);
  // fleet fields
  const companyName = String(formData.get("companyName") || "").trim() || null;
  const fleetSize = parseInt(String(formData.get("fleetSize") || ""), 10) || null;
  const vehicleTypes = formData.getAll("vehicleTypes").map(String).filter(Boolean);

  if (!title || title.length < 6) return { error: "Give the request a clear title (at least 6 characters)" };
  if (!description || description.length < 15) return { error: "Describe the part or service needed (at least 15 characters)" };

  const town = townId ? await prisma.town.findUnique({ where: { id: townId } }) : null;

  const closesDays = urgency === "URGENT" ? 7 : 30;
  const request = await prisma.partsRequest.create({
    data: {
      ref: requestRef(),
      buyerId: user.id,
      type: type === "FLEET" ? "FLEET" : type,
      title: title.slice(0, 120),
      description,
      categoryId, makeId, modelId, engineId, year,
      partNumber,
      budgetMin, budgetMax,
      urgency,
      photos: photos.length ? JSON.stringify(photos) : null,
      provinceId: town?.provinceId, districtId: town?.districtId, townId: town?.id,
      contactPref,
      companyName: type === "FLEET" ? companyName : null,
      fleetSize: type === "FLEET" ? fleetSize : null,
      vehicleTypes: type === "FLEET" && vehicleTypes.length ? JSON.stringify(vehicleTypes) : null,
      closesAt: new Date(Date.now() + closesDays * 24 * 3600_000),
    },
  });

  // Notify relevant suppliers (sellers + yards matching the vehicle make when set)
  const recipients = await supplierUserIdsFor({ makeId, categoryId, townId });
  if (recipients.length) {
    await notifyMany(recipients, {
      type: "QUOTATION",
      title: type === "FLEET" ? "New fleet request" : "New parts request",
      body: `${title}${town ? ` - ${town.name}` : ""}. Respond with a quotation from your dashboard.`,
      link: "/dashboard/requests",
    });
  }

  revalidatePath("/dashboard/requests");
  revalidatePath("/request-a-part");
  return { ok: true, ref: request.ref };
}

async function supplierUserIdsFor(opts: { makeId: string | null; categoryId: string | null; townId: string | null }): Promise<string[]> {
  const sellers = await prisma.sellerProfile.findMany({
    where: { user: { accountStatus: "ACTIVE", emailVerified: true } },
    select: { userId: true, townId: true },
    take: 200,
  });
  const yards = await prisma.breakingYardProfile.findMany({
    where: { user: { accountStatus: "ACTIVE", emailVerified: true } },
    select: { userId: true, townId: true },
    take: 200,
  });
  // Relevant first: same town; cap notifications to a sensible number
  const all = [...sellers, ...yards];
  const sameTown = opts.townId ? all.filter((p) => p.townId === opts.townId) : [];
  const rest = opts.townId ? all.filter((p) => p.townId !== opts.townId) : all;
  const ordered = [...sameTown, ...rest].slice(0, 100);
  return ordered.map((p) => p.userId);
}

// ---------------- Supplier: submit a quotation (spends a lead credit) ----------------
export async function submitQuotationAction(input: {
  requestId: string;
  price: number;
  partState?: PartState;
  partOrigin?: PartOrigin;
  leadTimeDays?: number;
  deliveryNote?: string;
  note?: string;
}): Promise<{ ok: boolean; error?: string }> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "Please log in" };
  }

  const request = await prisma.partsRequest.findUnique({ where: { id: input.requestId } });
  if (!request) return { ok: false, error: "Request not found" };
  if (request.status !== "OPEN") return { ok: false, error: "This request is closed" };
  if (request.buyerId === user.id) return { ok: false, error: "You cannot quote your own request" };

  const seller = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
  const yard = await prisma.breakingYardProfile.findUnique({ where: { userId: user.id } });
  if (!seller && !yard) return { ok: false, error: "Only registered sellers and breaking yards can submit quotations" };

  const existing = await prisma.quotation.findFirst({
    where: { requestId: input.requestId, OR: [{ sellerId: seller?.id }, { yardId: yard?.id }] },
  });
  if (existing) return { ok: false, error: "You have already quoted this request" };

  // Lead economics: each supplier gets a monthly free-quota from their plan
  // (matching the quota advertised on the Leads page); beyond it, 1 lead
  // credit per quotation. The quota is per calendar month, not lifetime.
  const balance = await leadBalance(user.id);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const monthlyCount = await prisma.quotation.count({
    where: { OR: [{ sellerId: seller?.id ?? "" }, { yardId: yard?.id ?? "" }], createdAt: { gte: monthStart } },
  });
  const { activePlan } = await import("@/lib/subscriptions");
  const plan = await activePlan(user.id, "SELLER");
  const freeQuota = plan?.leadCreditsPerMonth ?? 3;
  const withinFree = monthlyCount < freeQuota;
  if (!withinFree && balance < 1) {
    return { ok: false, error: `Your ${freeQuota}/month free quotation quota is used and you have no lead credits. Buy credits in Dashboard > Leads to respond.` };
  }
  if (!input.price || input.price <= 0) return { ok: false, error: "Enter a valid price" };

  let spent = false;
  if (!withinFree) {
    spent = await spendLeadCredit(user.id, input.requestId, `Quotation on ${request.ref}`);
    if (!spent) return { ok: false, error: "No lead credits left. Buy credits in Dashboard > Leads to respond." };
  }

  const [, quotation] = await prisma.$transaction([
    prisma.partsRequest.update({ where: { id: request.id }, data: { quotedCount: { increment: 1 }, status: "QUOTED" } }),
    prisma.quotation.create({
      data: {
        requestId: request.id,
        sellerId: seller?.id, yardId: yard?.id,
        price: input.price,
        partState: input.partState, partOrigin: input.partOrigin,
        leadTimeDays: input.leadTimeDays,
        deliveryNote: input.deliveryNote,
        note: input.note,
        leadSpent: spent,
      },
    }),
  ]);

  await notify(request.buyerId, {
    type: "QUOTATION",
    title: `New quotation on ${request.ref}`,
    body: `A supplier quoted for "${request.title}". Compare and respond in your dashboard.`,
    link: "/dashboard/my-requests",
  });
  await emitQuotationReceived(quotation.id).catch(() => {});

  revalidatePath("/dashboard/requests");
  return { ok: true };
}

// ---------------- Buyer: accept / reject a quotation ----------------
export async function respondToQuotationAction(quotationId: string, action: "ACCEPT" | "REJECT"): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  const quotation = await prisma.quotation.findUnique({ where: { id: quotationId }, include: { request: true, seller: { include: { user: true } }, yard: { include: { user: true } } } });
  if (!quotation) return { ok: false, error: "Quotation not found" };
  if (quotation.request.buyerId !== user.id) return { ok: false, error: "Not your request" };
  // Status guard: only open quotations can be responded to.
  if (quotation.status !== "SUBMITTED") return { ok: false, error: `This quotation is already ${quotation.status.toLowerCase()}` };
  if (["FULFILLED", "CLOSED", "CANCELLED"].includes(quotation.request.status)) {
    return { ok: false, error: "This request is closed" };
  }

  await prisma.quotation.update({
    where: { id: quotationId },
    data: { status: action === "ACCEPT" ? "ACCEPTED" : "REJECTED" },
  });

  if (action === "ACCEPT") {
    // Auto-reject sibling quotations and fulfil the request.
    await prisma.quotation.updateMany({
      where: { requestId: quotation.requestId, id: { not: quotationId }, status: "SUBMITTED" },
      data: { status: "REJECTED" },
    });
    await prisma.partsRequest.update({ where: { id: quotation.requestId }, data: { status: "FULFILLED" } });
    const supplierUserId = quotation.seller?.userId || quotation.yard?.userId;
    if (supplierUserId) {
      await notify(supplierUserId, {
        type: "QUOTATION",
        title: "Your quotation was accepted",
        body: `Buyer accepted your quotation on ${quotation.request.ref}. Contact details are in the request thread.`,
        link: "/dashboard/requests",
      });
      const { emitQuotationAccepted } = await import("@/lib/email/events");
      await emitQuotationAccepted(quotationId).catch(() => {});
    }
  } else {
    const supplierUserId = quotation.seller?.userId || quotation.yard?.userId;
    if (supplierUserId) {
      await notify(supplierUserId, {
        type: "QUOTATION",
        title: "Your quotation was declined",
        body: `The buyer declined your quotation on ${quotation.request.ref}.`,
        link: "/dashboard/requests",
      });
    }
  }
  revalidatePath("/dashboard/my-requests");
  revalidatePath("/dashboard/requests");
  return { ok: true };
}

// ---------------- Buyer: close own request ----------------
export async function closePartsRequestAction(requestId: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await prisma.partsRequest.updateMany({
    where: { id: requestId, buyerId: user.id },
    data: { status: "CLOSED" },
  });
  revalidatePath("/dashboard/requests");
  return { ok: true };
}

export async function markRequestFulfilledAction(requestId: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await prisma.partsRequest.updateMany({
    where: { id: requestId, buyerId: user.id },
    data: { status: "FULFILLED" },
  });
  revalidatePath("/dashboard/requests");
  return { ok: true };
}

export type { QuotationStatus };
