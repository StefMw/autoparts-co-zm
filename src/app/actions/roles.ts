"use server";

import { revalidatePath } from "next/cache";
import { requireUser, allUserRoles } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { randomSuffix } from "@/lib/utils";
import { notify } from "@/lib/notify";

const VALID_ROLES = ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"];

/** Add a business role to the current account (spec Part 4.1: one account may
 * hold several business roles without creating multiple accounts). */
export async function addUserRoleAction(role: string, businessName: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  if (!VALID_ROLES.includes(role)) return { ok: false, error: "Invalid role" };
  const held = allUserRoles(user);
  if (held.includes(role as never)) return { ok: false, error: "You already hold this role" };

  // Create the profile skeleton for the new role where one is required.
  const displayName = role === "BUYER" ? user.name : (businessName || user.name).slice(0, 60);
  const slugBase = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  const slug = `${slugBase}-${randomSuffix(4)}`;
  const phone = user.phone;

  if (role === "SELLER" && !user.sellerProfile) {
    await prisma.sellerProfile.create({
      data: { userId: user.id, businessName: displayName, slug, kind: "SHOP", phone, townId: user.townId, provinceId: user.provinceId },
    });
  } else if (role === "BREAKING_YARD" && !user.yardProfile) {
    await prisma.breakingYardProfile.create({
      data: { userId: user.id, name: displayName, slug, phone, townId: user.townId, provinceId: user.provinceId },
    });
  } else if (role === "MECHANIC" && !user.mechanicProfile) {
    await prisma.mechanicProfile.create({
      data: { userId: user.id, displayName, slug, townId: user.townId, provinceId: user.provinceId, mobileService: false },
    });
    const mech = await prisma.mechanicProfile.findUnique({ where: { userId: user.id } });
    if (mech) {
      await prisma.mechanicAvailability.createMany({
        data: [0, 1, 2, 3, 4, 5].map((wd) => ({ mechanicId: mech.id, weekday: wd, startMins: 8 * 60, endMins: 17 * 60 })),
      });
    }
  } else if (role === "GARAGE" && !user.garageProfile) {
    await prisma.garageProfile.create({
      data: { userId: user.id, name: displayName, slug, phone, townId: user.townId, provinceId: user.provinceId },
    });
  } else if (role === "FLEET" && !user.fleetProfile) {
    await prisma.fleetProfile.create({
      data: { userId: user.id, companyName: displayName, slug, contactPhone: phone, townId: user.townId },
    });
  }

  const extra: string[] = user.extraRoles ? (JSON.parse(user.extraRoles) as string[]) : [];
  if (!extra.includes(role)) extra.push(role);
  await prisma.user.update({ where: { id: user.id }, data: { extraRoles: JSON.stringify(extra) } });

  await notify(user.id, {
    type: "SYSTEM",
    title: "New business role added",
    body: `Your account can now also operate as ${role.replace("_", " ").toLowerCase()}. Switch roles from Settings.`,
    link: "/dashboard/settings",
  });

  revalidatePath("/dashboard/settings");
  return { ok: true };
}
