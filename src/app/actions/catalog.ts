"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { Transmission, DonorStatus, PartState, DonorPartStatus } from "@prisma/client";

const DONOR_CHECKLIST = [
  "Engine", "Gearbox", "Front bumper", "Rear bumper", "Doors", "Headlights", "Tail lights",
  "Side mirrors", "Alternator", "Starter motor", "Suspension components", "Interior components",
  "Body panels", "Wheels & rims", "Battery", "Radiator", "Air conditioning", "Seats", "Dashboard",
  "Windscreen", "Boot lid", "Fuel tank", "Exhaust", "Differential", " prop shaft", "ECU & electronics",
];

export async function createDonorVehicleAction(
  _prev: { error?: string; ok?: boolean; donorId?: string } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  } catch (e) {
    if ((e as Error).message === "FORBIDDEN") return { error: "Only breaking-yard accounts can register donor vehicles." };
    return { error: "Please log in" };
  }
  const yard = user.yardProfile;
  if (!yard) return { error: "Yard profile missing" };

  const makeId = String(formData.get("makeId") || "");
  const modelId = String(formData.get("modelId") || "");
  const year = parseInt(String(formData.get("year") || ""), 10) || null;
  const engineId = String(formData.get("engineId") || "") || null;
  const engineText = String(formData.get("engineText") || "").trim() || null;
  const trans = (String(formData.get("trans") || "") || null) as Transmission | null;
  const bodyType = String(formData.get("bodyType") || "").trim() || null;
  const colour = String(formData.get("colour") || "").trim() || null;
  const mileageKm = parseInt(String(formData.get("mileageKm") || ""), 10) || null;
  const regPlate = String(formData.get("regPlate") || "").trim() || null;
  const vinLast4 = String(formData.get("vinLast4") || "").trim() || null;
  const status = (String(formData.get("status") || "IN_YARD") as DonorStatus);
  const notes = String(formData.get("notes") || "").trim() || null;
  const images = formData.getAll("images").map(String).filter(Boolean);
  const withChecklist = formData.get("withChecklist") === "on";

  if (!makeId || !modelId) return { error: "Select the vehicle make and model" };

  const donor = await prisma.donorVehicle.create({
    data: {
      yardId: yard.id, makeId, modelId, year, engineId, engineText, trans, bodyType,
      colour, mileageKm, regPlate, vinLast4, status, notes,
      images: images.length ? JSON.stringify(images.slice(0, 6)) : null,
    },
  });

  if (withChecklist) {
    const categories = await prisma.category.findMany({ where: { parentId: null } });
    const catByName: Record<string, string> = {
      "Engine": "Engine Parts", "Gearbox": "Transmission and Gearbox", "Front bumper": "Body Parts",
      "Rear bumper": "Body Parts", "Doors": "Body Parts", "Headlights": "Lights and Lighting",
      "Tail lights": "Lights and Lighting", "Side mirrors": "Body Parts", "Alternator": "Electrical Components",
      "Starter motor": "Electrical Components", "Suspension components": "Suspension and Steering",
      "Interior components": "Interior Parts", "Body panels": "Body Parts", "Wheels & rims": "Wheels, Rims and Tyres",
      "Battery": "Batteries", "Radiator": "Cooling System", "Air conditioning": "Air Conditioning",
      "Seats": "Interior Parts", "Dashboard": "Interior Parts", "Windscreen": "Body Parts",
      "Boot lid": "Body Parts", "Fuel tank": "Fuel System", "Exhaust": "Exhaust System",
      "Differential": "Transmission and Gearbox", "ECU & electronics": "Electrical Components",
    };
    await prisma.donorVehiclePart.createMany({
      data: DONOR_CHECKLIST.map((name) => ({
        donorVehicleId: donor.id,
        name: name.trim(),
        categoryId: categories.find((c) => c.name === catByName[name])?.id ?? null,
        partState: "USED" as PartState,
        status: "AVAILABLE" as DonorPartStatus,
        priceOnRequest: true,
      })),
    });
  }

  revalidatePath("/dashboard/yard");
  return { ok: true, donorId: donor.id };
}

export async function updateDonorVehicleAction(donorId: string, data: { status?: DonorStatus; notes?: string; mileageKm?: number }): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  const donor = await prisma.donorVehicle.findUnique({ where: { id: donorId } });
  if (!donor) return { ok: false, error: "Not found" };
  if (user.role !== "ADMIN" && donor.yardId !== user.yardProfile?.id) return { ok: false, error: "Not your donor vehicle" };
  await prisma.donorVehicle.update({ where: { id: donorId }, data });
  revalidatePath("/dashboard/yard");
  return { ok: true };
}

export async function deleteDonorVehicleAction(donorId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  const donor = await prisma.donorVehicle.findUnique({ where: { id: donorId } });
  if (!donor) return { ok: false, error: "Not found" };
  if (user.role !== "ADMIN" && donor.yardId !== user.yardProfile?.id) return { ok: false, error: "Not your donor vehicle" };
  await prisma.donorVehicle.delete({ where: { id: donorId } });
  revalidatePath("/dashboard/yard");
  return { ok: true };
}

export async function addDonorPartAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  const user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  const donorVehicleId = String(formData.get("donorVehicleId") || "");
  const name = String(formData.get("name") || "").trim();
  const categoryId = String(formData.get("categoryId") || "") || null;
  const partState = (String(formData.get("partState") || "USED") as PartState);
  const qualityNote = String(formData.get("qualityNote") || "").trim() || null;
  const priceRaw = String(formData.get("price") || "").trim();
  const price = priceRaw ? parseFloat(priceRaw) : null;
  const priceOnRequest = formData.get("priceOnRequest") === "on" || !price;
  const qty = Math.max(1, parseInt(String(formData.get("qty") || "1"), 10) || 1);
  const images = formData.getAll("images").map(String).filter(Boolean);

  const donor = await prisma.donorVehicle.findUnique({ where: { id: donorVehicleId } });
  if (!donor) return { error: "Donor vehicle not found" };
  if (user.role !== "ADMIN" && donor.yardId !== user.yardProfile?.id) return { error: "Not your donor vehicle" };
  if (!name) return { error: "Part name is required" };

  await prisma.donorVehiclePart.create({
    data: { donorVehicleId, name, categoryId, partState, qualityNote, price, priceOnRequest, qty, images: images.length ? JSON.stringify(images) : null },
  });
  revalidatePath("/dashboard/yard");
  return { ok: true };
}

export async function updateDonorPartAction(partId: string, data: { status?: DonorPartStatus; price?: number | null; priceOnRequest?: boolean; qty?: number; qualityNote?: string; partState?: PartState }): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  const part = await prisma.donorVehiclePart.findUnique({ where: { id: partId }, include: { donorVehicle: true } });
  if (!part) return { ok: false, error: "Not found" };
  if (user.role !== "ADMIN" && part.donorVehicle.yardId !== user.yardProfile?.id) return { ok: false, error: "Not your part" };
  await prisma.donorVehiclePart.update({ where: { id: partId }, data });
  revalidatePath("/dashboard/yard");
  return { ok: true };
}

export async function deleteDonorPartAction(partId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["BREAKING_YARD", "ADMIN"]);
  const part = await prisma.donorVehiclePart.findUnique({ where: { id: partId }, include: { donorVehicle: true } });
  if (!part) return { ok: false, error: "Not found" };
  if (user.role !== "ADMIN" && part.donorVehicle.yardId !== user.yardProfile?.id) return { ok: false, error: "Not your part" };
  await prisma.donorVehiclePart.delete({ where: { id: partId } });
  revalidatePath("/dashboard/yard");
  return { ok: true };
}

// ---------------- Services (mechanic/garage catalogue) ----------------
export async function saveServiceAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
) {
  let user;
  try {
    user = await requireRole(["MECHANIC", "GARAGE", "ADMIN"]);
  } catch {
    return { error: "Only mechanic and garage accounts manage services" };
  }
  const serviceId = String(formData.get("serviceId") || "");
  const categoryId = String(formData.get("categoryId") || "");
  const name = String(formData.get("name") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const priceType = (String(formData.get("priceType") || "QUOTE") as "FIXED" | "FROM" | "QUOTE");
  const priceFixed = parseFloat(String(formData.get("priceFixed") || "")) || null;
  const priceFrom = parseFloat(String(formData.get("priceFrom") || "")) || null;
  const durationMins = parseInt(String(formData.get("durationMins") || ""), 10) || null;
  const locationType = (String(formData.get("locationType") || "WORKSHOP") as "WORKSHOP" | "MOBILE" | "BOTH");
  const active = formData.get("active") !== null ? formData.get("active") === "on" : true;

  if (!categoryId) return { error: "Select a service category" };
  if (!name || name.length < 3) return { error: "Service name is required" };

  const data = { categoryId, name, description, priceType: priceType as never, priceFixed, priceFrom, durationMins, locationType: locationType as never, active };

  if (serviceId) {
    const existing = await prisma.service.findUnique({ where: { id: serviceId } });
    if (!existing) return { error: "Service not found" };
    const owns = user.role === "ADMIN" || (user.role === "MECHANIC" && existing.mechanicId === user.mechanicProfile?.id) || (user.role === "GARAGE" && existing.garageId === user.garageProfile?.id);
    if (!owns) return { error: "Not your service" };
    await prisma.service.update({ where: { id: serviceId }, data });
  } else {
    if (user.role === "MECHANIC") {
      if (!user.mechanicProfile) return { error: "Mechanic profile missing" };
      await prisma.service.create({ data: { ...data, providerType: "MECHANIC", mechanicId: user.mechanicProfile.id } as never });
    } else if (user.role === "GARAGE") {
      if (!user.garageProfile) return { error: "Garage profile missing" };
      await prisma.service.create({ data: { ...data, providerType: "GARAGE", garageId: user.garageProfile.id } as never });
    } else {
      return { error: "Admins must act through the provider account" };
    }
  }
  revalidatePath("/dashboard/services");
  return { ok: true };
}

export async function deleteServiceAction(serviceId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireRole(["MECHANIC", "GARAGE", "ADMIN"]);
  const service = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!service) return { ok: false, error: "Not found" };
  const owns = user.role === "ADMIN" || (user.role === "MECHANIC" && service.mechanicId === user.mechanicProfile?.id) || (user.role === "GARAGE" && service.garageId === user.garageProfile?.id);
  if (!owns) return { ok: false, error: "Not your service" };
  await prisma.service.delete({ where: { id: serviceId } });
  revalidatePath("/dashboard/services");
  return { ok: true };
}

// ---------------- Availability ----------------
export async function saveAvailabilityAction(formData: FormData): Promise<{ ok: boolean }> {
  const user = await requireRole(["MECHANIC"]);
  const mech = user.mechanicProfile;
  if (!mech) return { ok: false };
  for (let wd = 0; wd < 7; wd++) {
    const enabled = formData.get(`enabled-${wd}`) === "on";
    const start = parseInt(String(formData.get(`start-${wd}`) || "480"), 10);
    const end = parseInt(String(formData.get(`end-${wd}`) || "1020"), 10);
    const existing = await prisma.mechanicAvailability.findFirst({ where: { mechanicId: mech.id, weekday: wd } });
    if (existing) {
      await prisma.mechanicAvailability.update({ where: { id: existing.id }, data: { enabled, startMins: start, endMins: end } });
    } else {
      await prisma.mechanicAvailability.create({ data: { mechanicId: mech.id, weekday: wd, startMins: start, endMins: end, enabled } });
    }
  }
  revalidatePath("/dashboard/services");
  return { ok: true };
}
