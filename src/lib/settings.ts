// Platform settings engine — every commercial knob lives here,
// editable from Admin > Settings without code deployment.
import "server-only";
import { prisma } from "./db";

type SettingsCache = { data: Record<string, unknown>; at: number };
const g = globalThis as unknown as { __apSettings?: SettingsCache };

export async function getSettings(): Promise<Record<string, unknown>> {
  if (g.__apSettings && Date.now() - g.__apSettings.at < 15_000) return g.__apSettings.data;
  const rows = await prisma.platformSetting.findMany();
  const data: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      data[row.key] = JSON.parse(row.value);
    } catch {
      data[row.key] = row.value;
    }
  }
  g.__apSettings = { data, at: Date.now() };
  return data;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const settings = await getSettings();
  const v = settings[key];
  return (v === undefined || v === null ? fallback : v) as T;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await prisma.platformSetting.upsert({
    where: { key },
    update: { value: JSON.stringify(value) },
    create: {
      key,
      value: JSON.stringify(value),
      type: typeof value === "boolean" ? "boolean" : typeof value === "number" ? "number" : typeof value === "object" ? "json" : "string",
    },
  });
  g.__apSettings = undefined;
}

export function invalidateSettings(): void {
  g.__apSettings = undefined;
}

// Frequently used typed accessors
export async function bookingDefaultCommission(): Promise<number> {
  return getSetting<number>("booking.default_commission_pct", 8);
}

export async function listingDurationDays(): Promise<number> {
  return getSetting<number>("listing.duration_days", 30);
}

export async function leadCostPerContact(): Promise<number> {
  return getSetting<number>("leads.cost_per_contact", 1);
}

export async function manualPaymentInstructions(): Promise<string> {
  return getSetting<string>(
    "payments.manual_instructions",
    "Pay by bank transfer or Mobile Money and enter the transaction reference."
  );
}

export async function manualPaymentExpiryHours(): Promise<number> {
  return getSetting<number>("payments.expires_hours", 48);
}

export async function storefrontPrice(): Promise<number> {
  return getSetting<number>("storefront.price_monthly", 150);
}

export async function verificationFee(): Promise<number> {
  return getSetting<number>("verification.fee", 100);
}
