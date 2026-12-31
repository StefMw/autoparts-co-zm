// Payment settings engine (task 36). Every commercial knob lives in
// PlatformSetting so administrators can change methods, routing, fees
// and limits from Admin > Payment Management without deployment.
import "server-only";
import { prisma } from "@/lib/db";
import { getSettings, setSetting } from "@/lib/settings";
import type { PaymentMethod, PaymentPurpose } from "@prisma/client";

export type ProviderCode = "FLUTTERWAVE" | "ZYNLEPAY" | "DPO";

export interface MethodRouting {
  primary: ProviderCode;
  secondary?: ProviderCode | null;
  tertiary?: ProviderCode | null;
}

export interface FeePolicy {
  percent: number; // e.g. 3.5
  fixed: number; // flat K charge
  whoPays: "customer" | "platform"; // who absorbs the provider fee
}

export interface PurposePaymentSettings {
  enabledMethods: PaymentMethod[];
  minAmount: number;
  maxAmount: number;
  fee?: FeePolicy;
  autoFailover: boolean;
  expiryMinutes: number;
}

export interface GlobalPaymentSettings {
  currency: string;
  minAmount: number;
  maxAmount: number;
  expiryMinutes: number;
  autoFailover: boolean;
  retryMax: number;
  fee: FeePolicy;
}

const METHOD_LABELS: Record<string, string> = {
  AIRTEL_MONEY: "Airtel Money",
  MTN_MOMO: "MTN Mobile Money",
  ZAMTEL_KWACHA: "Zamtel Kwacha",
  CARD: "Visa / Mastercard",
  BANK_TRANSFER: "Bank transfer",
  MANUAL: "Manual transfer",
  CASH: "Cash",
  OTHER: "Other",
};

const METHOD_DESCRIPTIONS: Record<string, string> = {
  AIRTEL_MONEY: "Pay securely using your Airtel Money wallet.",
  MTN_MOMO: "Pay securely using your MTN Mobile Money wallet.",
  ZAMTEL_KWACHA: "Pay using your Zamtel wallet, where available.",
  CARD: "Pay securely using your Visa or Mastercard debit/credit card.",
  BANK_TRANSFER: "Pay by bank transfer and submit your reference for verification.",
  MANUAL: "Pay offline and have our team verify your transfer.",
  CASH: "Pay with cash on collection, where arranged.",
  OTHER: "Other agreed payment arrangement.",
};

export function methodLabel(m: string): string {
  return METHOD_LABELS[m] || m;
}
export function methodDescription(m: string): string {
  return METHOD_DESCRIPTIONS[m] || "";
}

const DEFAULT_ROUTING: Record<string, MethodRouting> = {
  AIRTEL_MONEY: { primary: "FLUTTERWAVE", secondary: "ZYNLEPAY", tertiary: "DPO" },
  MTN_MOMO: { primary: "FLUTTERWAVE", secondary: "ZYNLEPAY", tertiary: "DPO" },
  ZAMTEL_KWACHA: { primary: "ZYNLEPAY", secondary: "FLUTTERWAVE", tertiary: "DPO" },
  CARD: { primary: "FLUTTERWAVE", secondary: "ZYNLEPAY", tertiary: "DPO" },
  BANK_TRANSFER: { primary: "ZYNLEPAY", secondary: null },
  MANUAL: { primary: "ZYNLEPAY", secondary: null },
};

const ALL_METHODS: PaymentMethod[] = ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"];

// ---------------- Global settings ----------------
export async function getGlobalPaymentSettings(): Promise<GlobalPaymentSettings> {
  const s = await getSettings();
  return {
    currency: (s["payments.currency"] as string) || "ZMW",
    minAmount: (s["payments.min_amount"] as number) ?? 1,
    maxAmount: (s["payments.max_amount"] as number) ?? 200_000,
    expiryMinutes: (s["payments.expiry_minutes"] as number) ?? 60,
    autoFailover: (s["payments.auto_failover"] as boolean) ?? true,
    retryMax: (s["payments.retry_max"] as number) ?? 3,
    fee: (s["payments.fee"] as FeePolicy) || { percent: 2.9, fixed: 1, whoPays: "platform" },
  };
}

export async function saveGlobalPaymentSettings(patch: Partial<GlobalPaymentSettings>): Promise<void> {
  const current = await getGlobalPaymentSettings();
  const next = { ...current, ...patch };
  await setSetting("payments.currency", next.currency);
  await setSetting("payments.min_amount", next.minAmount);
  await setSetting("payments.max_amount", next.maxAmount);
  await setSetting("payments.expiry_minutes", next.expiryMinutes);
  await setSetting("payments.auto_failover", next.autoFailover);
  await setSetting("payments.retry_max", next.retryMax);
  await setSetting("payments.fee", next.fee);
}

// ---------------- Enabled methods ----------------
export async function getEnabledMethods(): Promise<PaymentMethod[]> {
  const s = await getSettings();
  const enabled = (s["payments.enabled_methods"] as PaymentMethod[]) || ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"];
  return enabled;
}

export async function setEnabledMethods(methods: PaymentMethod[]): Promise<void> {
  await setSetting("payments.enabled_methods", methods);
}

/**
 * Methods actually offered to the customer at checkout: enabled by the
 * admin AND either a genuinely offline method (bank transfer / manual /
 * cash - verified by an administrator before anything activates) or
 * processable by at least one provider that is LIVE and credentialed.
 * Online methods with no live provider are never displayed, so the
 * checkout can never start a charge that is not real (task 35B).
 */
export async function getOfferableMethods(): Promise<PaymentMethod[]> {
  const [enabled, providers, { isProviderLive }] = await Promise.all([
    getEnabledMethods(),
    prisma.paymentProviderConfig.findMany({ where: { enabled: true } }),
    import("./providers"),
  ]);
  const OFFLINE = new Set<string>(["BANK_TRANSFER", "MANUAL", "CASH", "OTHER"]);
  const capable = new Set<string>();
  for (const p of providers) {
    if (!(await isProviderLive(p.code))) continue;
    for (const m of JSON.parse(p.supportedMethods || "[]")) capable.add(m);
  }
  return enabled.filter((m) => OFFLINE.has(m) || capable.has(m));
}

// ---------------- Routing ----------------
export async function getRouting(): Promise<Record<string, MethodRouting>> {
  const s = await getSettings();
  const stored = (s["payments.routing"] as Record<string, MethodRouting>) || {};
  // Per-method merge: stored admin choices win field-by-field, but new
  // default hops (e.g. a newly added provider) still apply for methods
  // the admin has never explicitly re-ordered.
  const merged: Record<string, MethodRouting> = {};
  for (const method of Object.keys(DEFAULT_ROUTING)) {
    merged[method] = { ...DEFAULT_ROUTING[method], ...(stored[method] || {}) };
  }
  for (const method of Object.keys(stored)) {
    if (!merged[method]) merged[method] = stored[method];
  }
  return merged;
}

export async function setRouting(method: string, routing: MethodRouting): Promise<void> {
  const routing_all = await getRouting();
  routing_all[method] = routing;
  await setSetting("payments.routing", routing_all);
}

// ---------------- Per-purpose settings ----------------
const PURPOSE_METHODS: Partial<Record<PaymentPurpose, PaymentMethod[]>> = {
  SUBSCRIPTION: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"],
  PROMOTION: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"],
  LEAD_CREDITS: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"],
  ADVERTISING: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"],
  BOOKING: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"],
  BOOKING_COMMISSION: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"],
  VERIFICATION: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"],
  STOREFRONT: ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"],
};

export async function getPurposeSettings(purpose: PaymentPurpose): Promise<PurposePaymentSettings> {
  const s = await getSettings();
  const overrides = (s["payments.purpose_settings"] as Record<string, Partial<PurposePaymentSettings>>) || {};
  const o = overrides[purpose] || {};
  const g = await getGlobalPaymentSettings();
  return {
    enabledMethods: o.enabledMethods || PURPOSE_METHODS[purpose] || ALL_METHODS,
    minAmount: o.minAmount ?? g.minAmount,
    maxAmount: o.maxAmount ?? g.maxAmount,
    fee: o.fee || g.fee,
    autoFailover: o.autoFailover ?? g.autoFailover,
    expiryMinutes: o.expiryMinutes ?? g.expiryMinutes,
  };
}

export async function savePurposeSettings(purpose: PaymentPurpose, patch: Partial<PurposePaymentSettings>): Promise<void> {
  const s = await getSettings();
  const overrides = (s["payments.purpose_settings"] as Record<string, Partial<PurposePaymentSettings>>) || {};
  overrides[purpose] = { ...(overrides[purpose] || {}), ...patch };
  await setSetting("payments.purpose_settings", overrides);
}

export async function ensurePaymentSettings(): Promise<void> {
  const s = await getSettings();
  if (!s["payments.enabled_methods"]) await setEnabledMethods(ALL_METHODS);
  if (!s["payments.routing"]) await setSetting("payments.routing", DEFAULT_ROUTING);
}
