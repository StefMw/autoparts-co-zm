// Email preferences: separate transactional from marketing communication,
// with consent records and one-click unsubscribe. Essential emails
// (password resets, receipts, security alerts) always send.
import "server-only";
import { prisma } from "@/lib/db";
import { siteUrl } from "./providers";
import type { PrefKey } from "./types";

export interface EmailPrefs {
  userId: string;
  marketing: boolean;
  promotions: boolean;
  productAlerts: boolean;
  savedSearchAlerts: boolean;
  businessUpdates: boolean;
  bookingReminders: boolean;
  unsubscribeToken: string;
}

export async function getOrCreatePrefs(userId: string): Promise<EmailPrefs> {
  const existing = await prisma.emailPreference.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.emailPreference.create({ data: { userId } });
}

/** Can we email this user for the given preference area? */
export async function canEmailUser(userId: string | null | undefined, pref: PrefKey): Promise<boolean> {
  if (!userId) return true; // not a platform user (e.g. guest enquiry): no prefs to respect
  if (!pref) return true; // transactional/essential
  const prefs = await getOrCreatePrefs(userId);
  return prefs[pref];
}

export async function setPrefs(
  userId: string,
  values: Partial<Pick<EmailPrefs, "marketing" | "promotions" | "productAlerts" | "savedSearchAlerts" | "businessUpdates" | "bookingReminders">>,
  ip?: string
): Promise<void> {
  await getOrCreatePrefs(userId);
  await prisma.emailPreference.update({ where: { userId }, data: values });
  await prisma.auditLog.create({
    data: {
      action: "EMAIL_CONSENT_UPDATED",
      entityType: "EmailPreference",
      entityId: userId,
      meta: JSON.stringify(values),
      ip: ip || null,
    },
  });
}

export function unsubscribeUrl(token: string): string {
  return `${siteUrl()}/unsubscribe/${token}`;
}

/** Verify an unsubscribe token and return the owning user. */
export async function userByUnsubscribeToken(token: string) {
  const prefs = await prisma.emailPreference.findUnique({ where: { unsubscribeToken: token }, include: { user: true } });
  return prefs?.user ?? null;
}
