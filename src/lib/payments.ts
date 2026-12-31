// Payment facade - stable import surface for the rest of the app.
// The implementation lives in ./payments/* (adapters, routing engine,
// webhook processor, ledger, reconciliation). MANUAL (offline/bank
// transfer + admin verification) remains available as a fallback flow.
// A payment NEVER activates a paid service until it reaches a verified
// successful state via the provider (webhook + server-side verify) or
// an administrator.
import "server-only";
import crypto from "crypto";
import { getSettings } from "./settings";

export { initiatePayment, completePayment, failPayment, routeAndCharge, initiateRefund, verifyPaymentServerSide, processProviderWebhook, transitionPayment, runReconciliation, checkProviderHealth, normalizeZmPhone } from "./payments/service";
export type { InitiateResult, PaymentRequest } from "./payments/service";
export { getOfferableMethods, getEnabledMethods, getRouting, setRouting, getGlobalPaymentSettings, saveGlobalPaymentSettings, getPurposeSettings, savePurposeSettings, setEnabledMethods, methodLabel, methodDescription } from "./payments/config";
export { getAdapter, isProviderLive, isProviderDown } from "./payments/providers";
export { encryptJson, decryptJson, maskSecret } from "./payments/crypto";

/** Verify a Flutterwave webhook signature ("verif-hash" scheme). */
export function verifyFlutterwaveSignature(rawBody: string, signature: string | null): boolean {
  const hashSecret = process.env.FLUTTERWAVE_SECRET_HASH;
  if (!hashSecret || !signature) return false;
  const expected = crypto.createHash("md5").update(rawBody + hashSecret).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export async function getManualPaymentInstructions(): Promise<string> {
  const settings = await getSettings();
  return (settings["payments.manual_instructions"] as string) || "Pay by bank transfer or Mobile Money and enter the transaction reference.";
}
