"use server";

import { revalidatePath } from "next/cache";
import { requireAdminFor, auditAction } from "../auth-helpers";
import { prisma } from "@/lib/db";
import { encryptJson } from "@/lib/payments/crypto";
import { setSetting, invalidateSettings } from "@/lib/settings";
import {
  saveGlobalPaymentSettings, setEnabledMethods, setRouting, savePurposeSettings, getPurposeSettings, getRouting, getEnabledMethods,
} from "@/lib/payments/config";
import { verifyPaymentServerSide, runReconciliation } from "@/lib/payments/service";
import type { PaymentMethod, PaymentPurpose } from "@prisma/client";

// ---------- Providers ----------
export async function adminSaveProviderAction(input: {
  code: string;
  enabled: boolean;
  mode: "test" | "live";
  publicKey?: string;
  secretKey?: string;
  encryptionKey?: string;
  apiKey?: string;
  merchantId?: string;
  apiEndpoint?: string;
  companyToken?: string;
  serviceType?: string;
  webhookSecret?: string;
  supportedMethods: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const cfg = await prisma.paymentProviderConfig.findUnique({ where: { code: input.code } });
  if (!cfg) return { ok: false, error: "Unknown provider" };

  const { decryptJson } = await import("@/lib/payments/crypto");
  const existingCreds = decryptJson<Record<string, string>>(cfg.credentialsEnc) || {};
  const nextCreds: Record<string, string> = { ...existingCreds };
  if (input.publicKey) nextCreds.publicKey = input.publicKey;
  if (input.secretKey) nextCreds.secretKey = input.secretKey;
  if (input.encryptionKey) nextCreds.encryptionKey = input.encryptionKey;
  if (input.apiKey) nextCreds.apiKey = input.apiKey;
  if (input.merchantId) nextCreds.merchantId = input.merchantId;
  if (input.apiEndpoint) nextCreds.apiEndpoint = input.apiEndpoint;
  if (input.companyToken) nextCreds.companyToken = input.companyToken;
  if (input.serviceType) nextCreds.serviceType = input.serviceType;

  await prisma.paymentProviderConfig.update({
    where: { code: input.code },
    data: {
      enabled: input.enabled,
      mode: input.mode,
      credentialsEnc: encryptJson(nextCreds),
      webhookSecretEnc: input.webhookSecret ? encryptJson({ webhookSecret: input.webhookSecret }) : cfg.webhookSecretEnc,
      supportedMethods: JSON.stringify(input.supportedMethods),
      connectionStatus: !input.enabled ? "DISABLED" : input.mode === "live" ? "CONNECTED" : "TEST_MODE",
      lastError: null,
    },
  });
  await auditAction(admin.id, `payments.provider.${input.enabled ? "enabled" : "disabled"}.${input.mode}`, "PaymentProviderConfig", input.code);
  revalidatePath("/admin/payments/providers");
  return { ok: true };
}

export async function adminProviderHealthDrillAction(code: string, down: boolean): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const current = await (await import("@/lib/settings")).getSetting<string[]>("payments.simulate.provider_down", []);
  const next = down ? [...new Set([...(current || []), code])] : (current || []).filter((c) => c !== code);
  await setSetting("payments.simulate.provider_down", next);
  await auditAction(admin.id, down ? "payments.drill.provider_down" : "payments.drill.provider_up", "PaymentProviderConfig", code);
  revalidatePath("/admin/payments/providers");
  return { ok: true };
}

// ---------- Methods & routing ----------
export async function adminSetMethodEnabledAction(method: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const current = await getEnabledMethods();
  const next = enabled ? [...new Set([...current, method as PaymentMethod])] : current.filter((m) => m !== method);
  await setEnabledMethods(next);
  await auditAction(admin.id, `payments.method.${enabled ? "enabled" : "disabled"}`, "PaymentMethod", method);
  revalidatePath("/admin/payments/methods");
  return { ok: true };
}

export async function adminSaveRoutingAction(method: string, primary: string, secondary: string, tertiary: string = ""): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  // Validate per-provider capability: the routed provider itself must support
  // this method (spec Part 12.5). Provider codes: MANUAL | FLUTTERWAVE | ZYNLEPAY | DPO.
  const providers = await prisma.paymentProviderConfig.findMany({ where: { enabled: true } });
  const supports = (providerCode: string): boolean => {
    if (providerCode === "MANUAL") return true; // manual verification always available
    const p = providers.find((x) => x.code === providerCode);
    if (!p) return false;
    try {
      return (JSON.parse(p.supportedMethods || "[]") as string[]).includes(method);
    } catch {
      return false;
    }
  };
  if (!supports(primary)) return { ok: false, error: `Primary provider ${primary} is not enabled or does not support ${method}` };
  if (secondary && !supports(secondary)) return { ok: false, error: `Secondary provider ${secondary} is not enabled or does not support ${method}` };
  if (secondary && secondary === primary) return { ok: false, error: "Secondary provider must differ from the primary" };
  if (tertiary && !supports(tertiary)) return { ok: false, error: `Tertiary provider ${tertiary} is not enabled or does not support ${method}` };
  if (tertiary && (tertiary === primary || tertiary === secondary)) return { ok: false, error: "Tertiary provider must differ from the primary and secondary" };
  await setRouting(method, {
    primary: primary as never,
    secondary: secondary === "" ? null : (secondary as never),
    tertiary: tertiary === "" ? null : (tertiary as never),
  });
  await auditAction(admin.id, "payments.routing.save", "PaymentMethod", method, { primary, secondary, tertiary });
  revalidatePath("/admin/payments/routing");
  return { ok: true };
}

// ---------- Global + per-purpose settings ----------
export async function adminSavePaymentSettingsAction(input: {
  minAmount: number;
  maxAmount: number;
  expiryMinutes: number;
  autoFailover: boolean;
  retryMax: number;
  feePercent: number;
  feeFixed: number;
  whoPaysFees: "customer" | "platform";
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  if (input.minAmount <= 0 || input.maxAmount <= input.minAmount) return { ok: false, error: "Amount limits are invalid" };
  await saveGlobalPaymentSettings({
    minAmount: input.minAmount,
    maxAmount: input.maxAmount,
    expiryMinutes: input.expiryMinutes,
    autoFailover: input.autoFailover,
    retryMax: input.retryMax,
    fee: { percent: input.feePercent, fixed: input.feeFixed, whoPays: input.whoPaysFees },
  });
  invalidateSettings();
  await auditAction(admin.id, "payments.settings.save", "PlatformSetting", "payments", { ...input });
  revalidatePath("/admin/payments/settings");
  return { ok: true };
}

export async function adminSavePurposeSettingsAction(input: {
  purpose: string;
  enabledMethods: string[];
  minAmount?: number;
  maxAmount?: number;
  expiryMinutes?: number;
  autoFailover?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  // Guard against wiping every method off a purpose by accident.
  if (input.enabledMethods.length === 0) return { ok: false, error: "Enable at least one payment method for this purpose" };
  await savePurposeSettings(input.purpose as PaymentPurpose, {
    enabledMethods: input.enabledMethods as PaymentMethod[],
    minAmount: input.minAmount,
    maxAmount: input.maxAmount,
    expiryMinutes: input.expiryMinutes,
    autoFailover: input.autoFailover,
  });
  await auditAction(admin.id, "payments.purpose_settings.save", "PaymentPurpose", input.purpose, { ...input });
  revalidatePath("/admin/payments/settings");
  return { ok: true };
}

export async function adminSaveFeePolicyAction(input: {
  purpose: string;
  percent: number;
  fixed: number;
  whoPays: "customer" | "platform";
}): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const current = await getPurposeSettings(input.purpose as PaymentPurpose);
  await savePurposeSettings(input.purpose as PaymentPurpose, {
    ...current,
    fee: { percent: input.percent, fixed: input.fixed, whoPays: input.whoPays },
  });
  await auditAction(admin.id, "payments.fee_policy.save", "PaymentPurpose", input.purpose, { ...input });
  revalidatePath("/admin/payments/fees");
  return { ok: true };
}


/**
 * Administrator confirms that money for a MANUAL payment actually arrived
 * (bank / mobile money transfer checked in the merchant account). This is
 * the ONLY path that activates an offline payment - it runs the same
 * verified-successful funnel (receipt + fulfilment) as a gateway webhook.
 */
export async function adminManualVerifyPaymentAction(paymentId: string): Promise<{ ok: boolean; status?: string; error?: string }> {
  const admin = await requireAdminFor("payments");
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) return { ok: false, error: "Payment not found" };
  if (payment.provider !== "MANUAL") return { ok: false, error: "Not a manual payment - use provider verification" };
  if (["SUCCESSFUL", "COMPLETED"].includes(payment.status)) return { ok: true, status: payment.status };
  const { completePayment } = await import("@/lib/payments/service");
  await completePayment(paymentId, admin.id, payment.providerRef || undefined);
  const fresh = await prisma.payment.findUnique({ where: { id: paymentId }, select: { status: true, receiptNumber: true } });
  await auditAction(admin.id, "payments.manual_verify", "Payment", paymentId, { status: fresh?.status, receipt: fresh?.receiptNumber });
  revalidatePath(`/admin/payments/${paymentId}`);
  revalidatePath("/admin/payments");
  return { ok: true, status: fresh?.status };
}

// ---------- Transactions ----------
export async function adminVerifyPaymentAction(paymentId: string): Promise<{ ok: boolean; status?: string; error?: string }> {
  const admin = await requireAdminFor("payments");
  const result = await verifyPaymentServerSide(paymentId, `admin:${admin.email}`);
  await auditAction(admin.id, "payments.verify", "Payment", paymentId, { result: result.status || result.error });
  revalidatePath(`/admin/payments/${paymentId}`);
  return { ok: result.ok, status: result.status, error: result.error };
}

export async function adminRunReconciliationAction(): Promise<{ ok: boolean; issues?: number; error?: string }> {
  const admin = await requireAdminFor("payments");
  const result = await runReconciliation();
  await auditAction(admin.id, "payments.reconciliation_run", "Payment", undefined, { issues: result.issues });
  revalidatePath("/admin/payments/reconciliation");
  return { ok: true, issues: result.issues };
}

export async function adminResolveReconciliationAction(id: string, status: "RESOLVED" | "IGNORED", note?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  await prisma.reconciliationIssue.update({
    where: { id },
    data: { status, resolvedById: admin.id, resolutionNote: note, resolvedAt: new Date() },
  });
  await auditAction(admin.id, `payments.reconciliation_${status.toLowerCase()}`, "ReconciliationIssue", id, { note });
  revalidatePath("/admin/payments/reconciliation");
  return { ok: true };
}

// ---------- Refunds ----------
export async function adminInitiateRefundAction(paymentId: string, amount: number, reason?: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const { initiateRefund } = await import("@/lib/payments/service");
  const result = await initiateRefund(paymentId, amount, admin.id, reason);
  await auditAction(admin.id, "payments.refund.initiate", "Payment", paymentId, { amount, reason, ok: result.ok, error: result.error });
  revalidatePath("/admin/payments/refunds");
  return result;
}

/** Retry a refund that previously failed — clears the REFUND_PENDING dead-end. */
export async function adminRetryRefundAction(refundId: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdminFor("payments");
  const refund = await prisma.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
  if (!refund) return { ok: false, error: "Refund not found" };
  if (refund.status === "COMPLETED") return { ok: false, error: "Refund already completed" };
  const { retryRefund } = await import("@/lib/payments/service");
  const result = await retryRefund(refundId, admin.id);
  await auditAction(admin.id, "payments.refund.retry", "Refund", refundId, { ...result });
  revalidatePath("/admin/payments/refunds");
  return result;
}

// ---------- Read helpers ----------
export async function paymentRoutingFor(methods: string[]) {
  return getRouting();
}
