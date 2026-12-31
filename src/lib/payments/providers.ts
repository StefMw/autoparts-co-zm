// Payment provider adapters (task 35).
// Each adapter implements the same ChargeContract, so the routing
// engine can swap providers without touching checkout code.
// REAL CHARGES ONLY: an adapter exists solely for a provider that the
// administrator has put in live mode with real merchant credentials.
// There is no built-in payment simulator anywhere in the platform - when
// no provider is live, checkout falls back to the manual/offline flow
// (bank transfer or mobile-money transfer verified by an administrator),
// so a service can never be activated without real money having moved.
// Customer-facing labels NEVER mention the provider - see
// config.methodLabel(); provider names appear only in the admin panel
// and the internal ledger.
import "server-only";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { decryptJson } from "./crypto";
import type { PaymentMethod } from "@prisma/client";

export interface ChargeRequest {
  txRef: string; // internal payment reference (never reused)
  amount: number;
  currency: string;
  method: PaymentMethod;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string; // msisdn 260...
  cardToken?: string; // hosted tokenized flow only
  description: string;
  webhookUrl: string;
  returnUrl: string;
}

export type ChargeKind = "ussd_push" | "hosted_redirect" | "direct";

export interface ChargeResult {
  ok: boolean;
  kind: ChargeKind;
  status: "PENDING" | "AWAITING_CUSTOMER_ACTION" | "PROCESSING";
  providerRef?: string;
  providerResponseRef?: string;
  checkoutUrl?: string;
  error?: string;
  raw?: Record<string, unknown>;
}

export interface VerifyResult {
  ok: boolean;
  status: "SUCCESSFUL" | "PENDING" | "FAILED";
  providerRef?: string;
  fee?: number;
  error?: string;
  raw?: Record<string, unknown>;
}

export interface VerifyInput {
  providerRef?: string | null;
  txRef?: string;
  /** When provided, adapters that receive the paid amount must cross-check it. */
  expectedAmount?: number;
}

export interface RefundResult {
  ok: boolean;
  providerRef?: string;
  error?: string;
}

export interface ProviderAdapter {
  readonly code: string;
  readonly name: string;
  /** Methods this provider can process right now (capability-aware). */
  supportedMethods(): Promise<PaymentMethod[]>;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  verify(input: VerifyInput): Promise<VerifyResult>;
  refund(input: { providerRef: string; amount: number }): Promise<RefundResult>;
  /** Validate an inbound webhook signature against the configured secret. */
  verifyWebhookSignature(rawBody: string, signature: string | null): Promise<boolean>;
}

async function getConfig(code: string) {
  return prisma.paymentProviderConfig.findUnique({ where: { code } });
}

async function creds(code: string): Promise<Record<string, string>> {
  const cfg = await getConfig(code);
  return decryptJson<Record<string, string>>(cfg?.credentialsEnc) || {};
}

/** Is this provider admin-marked as "down" (health drill / incident)? */
export async function isProviderDown(code: string): Promise<boolean> {
  const { getSetting } = await import("@/lib/settings");
  const down = (await getSetting<string[]>("payments.simulate.provider_down", [])) || [];
  return down.includes(code);
}

const LIVE_REQUIREMENTS: Record<string, string[]> = {
  FLUTTERWAVE: ["secretKey"],
  ZYNLEPAY: ["apiKey", "merchantId"],
  DPO: ["companyToken", "serviceType"],
};

/**
 * True ONLY when the provider is enabled, switched to live mode AND holds
 * the merchant credentials it needs. This is the single gate the routing
 * engine and the checkout method list use - with no live provider, online
 * methods are never offered and nothing can be charged (let alone
 * auto-approved) through a simulator.
 */
export async function isProviderLive(code: string): Promise<boolean> {
  const cfg = await getConfig(code);
  if (!cfg || !cfg.enabled || cfg.mode !== "live") return false;
  const c = (await creds(code)) || {};
  const required = LIVE_REQUIREMENTS[code] || [];
  return required.every((k) => !!c[k]);
}

// ============================================================
// LIVE FLUTTERWAVE ADAPTER (v3 API)
// ============================================================
class LiveFlutterwave implements ProviderAdapter {
  readonly code = "FLUTTERWAVE";
  readonly name = "Flutterwave";
  private secret: string;

  constructor(secret: string) {
    this.secret = secret;
  }

  async supportedMethods(): Promise<PaymentMethod[]> {
    const cfg = await getConfig(this.code);
    return (JSON.parse(cfg?.supportedMethods || "[]") as PaymentMethod[]) || ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"];
  }

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    try {
      if (req.method === "CARD") {
        // Hosted Standard checkout - card data never touches our servers.
        const res = await fetch("https://api.flutterwave.com/v3/payments", {
          method: "POST",
          headers: { Authorization: `Bearer ${this.secret}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            tx_ref: req.txRef,
            amount: req.amount,
            currency: req.currency,
            redirect_url: req.returnUrl,
            customer: { email: req.customerEmail, name: req.customerName, phone: req.customerPhone },
            customizations: { title: "Autoparts.co.zm", description: req.description },
          }),
        });
        const data = (await res.json()) as { status?: string; data?: { link?: string; id?: number } };
        if (data.status === "success" && data.data?.link) {
          return { ok: true, kind: "hosted_redirect", status: "AWAITING_CUSTOMER_ACTION", providerRef: String(data.data.id || req.txRef), providerResponseRef: data.data.id ? String(data.data.id) : undefined, checkoutUrl: data.data.link, raw: data as Record<string, unknown> };
        }
        return { ok: false, kind: "direct", status: "PENDING", error: `Flutterwave checkout failed (${data.status || res.status})` };
      }
      // Mobile money direct charge (Zambia).
      const network = req.method === "AIRTEL_MONEY" ? "AIRTEL" : req.method === "MTN_MOMO" ? "MTN" : "ZAMTEL";
      const type = req.method === "AIRTEL_MONEY" ? "mobile_money_zm" : req.method === "MTN_MOMO" ? "mobile_money_zm" : "mobile_money_zm";
      const res = await fetch(`https://api.flutterwave.com/v3/charges?type=${type}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          tx_ref: req.txRef,
          amount: req.amount,
          currency: req.currency,
          network,
          email: req.customerEmail,
          phone_number: req.customerPhone,
          fullname: req.customerName,
        }),
      });
      const data = (await res.json()) as { status?: string; message?: string; data?: { id?: number; status?: string; link?: string } };
      if (data.status === "success") {
        return {
          ok: true,
          kind: data.data?.link ? "hosted_redirect" : "ussd_push",
          status: "PENDING",
          providerRef: String(data.data?.id || ""),
          providerResponseRef: data.data?.id ? String(data.data.id) : undefined,
          checkoutUrl: data.data?.link,
          raw: data as Record<string, unknown>,
        };
      }
      return { ok: false, kind: "direct", status: "PENDING", error: data.message || `Flutterwave charge failed (${res.status})` };
    } catch (e) {
      return { ok: false, kind: "direct", status: "PENDING", error: `Flutterwave unreachable: ${String(e)}` };
    }
  }

  async verify(input: VerifyInput): Promise<VerifyResult> {
    try {
      const url = input.providerRef
        ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(input.providerRef)}/verify`
        : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(input.txRef || "")}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${this.secret}` } });
      const data = (await res.json()) as { status?: string; data?: { status?: string; amount?: number; currency?: string; tx_ref?: string; app_fee?: number; flw_ref?: string } };
      const d = data.data;
      if (data.status === "success" && d?.status === "successful") {
        if (input.expectedAmount != null && d.amount != null && Math.abs(Number(d.amount) - input.expectedAmount) > 0.01) {
          return { ok: false, status: "FAILED", error: `Flutterwave amount mismatch: provider ${d.amount} vs expected ${input.expectedAmount}`, raw: d as Record<string, unknown> };
        }
        return { ok: true, status: "SUCCESSFUL", providerRef: input.providerRef || d.flw_ref || undefined, fee: d.app_fee, raw: d as Record<string, unknown> };
      }
      if (d?.status === "pending" || d?.status === "new") return { ok: false, status: "PENDING", providerRef: input.providerRef || undefined, raw: d as Record<string, unknown> };
      return { ok: false, status: "FAILED", error: `Flutterwave status ${d?.status || "unknown"}` };
    } catch (e) {
      return { ok: false, status: "PENDING", error: `Flutterwave verify failed: ${String(e)}` };
    }
  }

  async refund(input: { providerRef: string; amount: number }): Promise<RefundResult> {
    try {
      const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(input.providerRef)}/refund`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: input.amount }),
      });
      const data = (await res.json()) as { status?: string; message?: string };
      return data.status === "success" ? { ok: true } : { ok: false, error: data.message || `HTTP ${res.status}` };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async verifyWebhookSignature(rawBody: string, signature: string | null): Promise<boolean> {
    const cfg = await getConfig(this.code);
    const stored = decryptJson<{ webhookSecret?: string }>(cfg?.webhookSecretEnc)?.webhookSecret;
    const secret = stored || process.env.FLUTTERWAVE_SECRET_HASH;
    if (!secret || !signature) return false;
    // Documented Flutterwave scheme: verif-hash header === configured secret hash.
    void rawBody;
    try {
      return crypto.timingSafeEqual(Buffer.from(secret), Buffer.from(signature));
    } catch {
      return false;
    }
  }
}

// ============================================================
// LIVE ZYNLEPAY ADAPTER (endpoint-configurable)
// ============================================================
class LiveZynlePay implements ProviderAdapter {
  readonly code = "ZYNLEPAY";
  readonly name = "ZynlePay";
  private creds: Record<string, string>;

  constructor(creds: Record<string, string>) {
    this.creds = creds;
  }

  private get endpoint(): string {
    return (this.creds.apiEndpoint || "https://api.zynlepay.com/v1").replace(/\/$/, "");
  }

  async supportedMethods(): Promise<PaymentMethod[]> {
    const cfg = await getConfig(this.code);
    return (JSON.parse(cfg?.supportedMethods || "[]") as PaymentMethod[]) || ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"];
  }

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    try {
      const res = await fetch(`${this.endpoint}/payments/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.creds.apiKey || ""}`,
          "X-Merchant-Id": this.creds.merchantId || "",
        },
        body: JSON.stringify({
          reference: req.txRef,
          amount: req.amount,
          currency: req.currency,
          method: req.method,
          msisdn: req.customerPhone,
          description: req.description,
          customer: { name: req.customerName, email: req.customerEmail },
          callback_url: req.webhookUrl,
          return_url: req.returnUrl,
        }),
      });
      const data = (await res.json()) as { status?: string; reference?: string; redirect_url?: string; message?: string; id?: string };
      if (res.ok && (data.status === "pending" || data.status === "success" || data.redirect_url)) {
        return {
          ok: true,
          kind: data.redirect_url ? "hosted_redirect" : "ussd_push",
          status: data.redirect_url ? "AWAITING_CUSTOMER_ACTION" : "PENDING",
          providerRef: data.reference || data.id || req.txRef,
          checkoutUrl: data.redirect_url,
          raw: data as Record<string, unknown>,
        };
      }
      return { ok: false, kind: "direct", status: "PENDING", error: data.message || `ZynlePay initiate failed (${res.status})` };
    } catch (e) {
      return { ok: false, kind: "direct", status: "PENDING", error: `ZynlePay unreachable: ${String(e)}` };
    }
  }

  async verify(input: VerifyInput): Promise<VerifyResult> {
    try {
      const id = input.providerRef || input.txRef || "";
      const res = await fetch(`${this.endpoint}/payments/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${this.creds.apiKey || ""}`, "X-Merchant-Id": this.creds.merchantId || "" },
      });
      const data = (await res.json()) as { status?: string; reference?: string; fee?: number };
      const s = data.status;
      if (s === "successful" || s === "success") return { ok: true, status: "SUCCESSFUL", providerRef: data.reference || id, fee: data.fee };
      if (s === "pending" || s === "processing") return { ok: false, status: "PENDING", providerRef: data.reference || id };
      return { ok: false, status: "FAILED", error: `ZynlePay status ${s || "unknown"}` };
    } catch (e) {
      return { ok: false, status: "PENDING", error: `ZynlePay verify failed: ${String(e)}` };
    }
  }

  async refund(input: { providerRef: string; amount: number }): Promise<RefundResult> {
    try {
      const res = await fetch(`${this.endpoint}/payments/${encodeURIComponent(input.providerRef)}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.creds.apiKey || ""}`, "X-Merchant-Id": this.creds.merchantId || "" },
        body: JSON.stringify({ amount: input.amount }),
      });
      return res.ok ? { ok: true } : { ok: false, error: `HTTP ${res.status}` };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async verifyWebhookSignature(rawBody: string, signature: string | null): Promise<boolean> {
    const cfg = await getConfig(this.code);
    const stored = decryptJson<{ webhookSecret?: string }>(cfg?.webhookSecretEnc)?.webhookSecret || process.env.ZYNLEPAY_WEBHOOK_SECRET;
    if (!stored || !signature) return false;
    const expected = crypto.createHmac("sha256", stored).update(rawBody).digest("hex");
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  }
}

// ============================================================
// LIVE DPO PAY (ZAMBIA) ADAPTER - Direct Pay Online XML API v6
// Docs: https://docs.dpopay.com/dpo-pay-by-network/reference/
//   - createToken   -> POST /API/v6/ (Transaction + Services levels)
//   - hosted page   -> https://secure.3gdirectpay.com/payv2.php?ID={TransToken}
//   - verifyToken   -> Result 000 = Transaction Paid
//   - refundToken   -> Result 000 = Refund successful
// Push notifications carry no HMAC signature; every reported success is
// therefore re-verified server-side against verifyToken before any money
// movement is trusted (see verifyWebhookSignature below).
// ============================================================
class LiveDPO implements ProviderAdapter {
  readonly code = "DPO";
  readonly name = "DPO Pay (Zambia)";
  private creds: Record<string, string>;

  constructor(creds: Record<string, string>) {
    this.creds = creds;
  }

  private get endpoint(): string {
    return (this.creds.apiEndpoint || "https://secure.3gdirectpay.com/API/v6/").replace(/([^/])$/, "$1/");
  }

  async supportedMethods(): Promise<PaymentMethod[]> {
    const cfg = await getConfig(this.code);
    return (JSON.parse(cfg?.supportedMethods || "[]") as PaymentMethod[]) || ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD"];
  }

  /** Minimal escape for user-provided strings inside the XML body. */
  private xmlEsc(v: string | undefined | null): string {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  private async postXml(xml: string): Promise<Record<string, string>> {
    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/xml; charset=utf-8", Accept: "application/xml" },
      body: xml,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`DPO API HTTP ${res.status}`);
    // Flat <API3G><Tag>value</Tag>...</API3G> responses - regex extract is
    // deliberate: no XML parser dependency, and DPO payloads stay flat.
    const out: Record<string, string> = {};
    const re = /<([A-Za-z][A-Za-z0-9_]*)>\s*([^<]*?)\s*<\/\1>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) out[m[1]] = m[2];
    return out;
  }

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    try {
      const names = (req.customerName || "").trim().split(/\s+/);
      const firstName = names[0] || "Customer";
      const lastName = names.slice(1).join(" ") || "Autoparts";
      const serviceType = this.creds.serviceType || "55575";
      const serviceDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 16).replace("T", " ").replace(/-/g, "/");
      const defaultPayment = req.method === "CARD" ? "CC" : "MO";
      const mno = req.method === "AIRTEL_MONEY" ? "airtel" : req.method === "MTN_MOMO" ? "mtn" : req.method === "ZAMTEL_KWACHA" ? "zamtel" : "";
      const phone = (req.customerPhone || "").replace(/^\+/, "");
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${this.xmlEsc(this.creds.companyToken)}</CompanyToken>
  <Request>createToken</Request>
  <Transaction>
    <PaymentAmount>${req.amount.toFixed(2)}</PaymentAmount>
    <PaymentCurrency>${this.xmlEsc(req.currency)}</PaymentCurrency>
    <CompanyRef>${this.xmlEsc(req.txRef)}</CompanyRef>
    <CompanyRefUnique>1</CompanyRefUnique>
    <PTL>60</PTL>
    <PTLtype>minutes</PTLtype>
    <RedirectURL>${this.xmlEsc(req.returnUrl)}</RedirectURL>
    <BackURL>${this.xmlEsc(req.returnUrl)}</BackURL>
    <customerEmail>${this.xmlEsc(req.customerEmail)}</customerEmail>
    <customerFirstName>${this.xmlEsc(firstName)}</customerFirstName>
    <customerLastName>${this.xmlEsc(lastName)}</customerLastName>
    <customerPhone>${this.xmlEsc(phone)}</customerPhone>
    <DefaultPayment>${defaultPayment}</DefaultPayment>
    <DefaultPaymentCountry>zambia</DefaultPaymentCountry>
    ${mno ? `<DefaultPaymentMNO>${mno}</DefaultPaymentMNO>` : ""}
  </Transaction>
  <Services>
    <Service>
      <ServiceType>${this.xmlEsc(serviceType)}</ServiceType>
      <ServiceDescription>${this.xmlEsc(req.description)}</ServiceDescription>
      <ServiceDate>${serviceDate}</ServiceDate>
    </Service>
  </Services>
</API3G>`;
      const data = await this.postXml(xml);
      const result = data.Result;
      if (result === "000" && data.TransToken) {
        return {
          ok: true,
          kind: "hosted_redirect",
          status: "AWAITING_CUSTOMER_ACTION",
          providerRef: data.TransToken,
          providerResponseRef: data.TransID || data.TransToken,
          checkoutUrl: `https://secure.3gdirectpay.com/payv2.php?ID=${encodeURIComponent(data.TransToken)}`,
          raw: data as Record<string, unknown>,
        };
      }
      return { ok: false, kind: "direct", status: "PENDING", error: `DPO createToken failed (${result || "no result"}): ${data.ResultExplanation || "unknown error"}` };
    } catch (e) {
      return { ok: false, kind: "direct", status: "PENDING", error: `DPO unreachable: ${String(e)}` };
    }
  }

  async verify(input: VerifyInput): Promise<VerifyResult> {
    try {
      const token = input.providerRef || "";
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${this.xmlEsc(this.creds.companyToken)}</CompanyToken>
  <Request>verifyToken</Request>
  ${token ? `<TransactionToken>${this.xmlEsc(token)}</TransactionToken>` : `<CompanyRef>${this.xmlEsc(input.txRef || "")}</CompanyRef>`}
</API3G>`;
      const data = await this.postXml(xml);
      const result = data.Result;
      if (result === "000") {
        // verifyToken returns the final paid amount - cross-check it.
        const paid = Number(data.TransactionAmount);
        if (input.expectedAmount != null && Number.isFinite(paid) && paid > 0 && Math.abs(paid - input.expectedAmount) > 0.01) {
          return { ok: false, status: "FAILED", error: `DPO amount mismatch: provider ${paid} vs expected ${input.expectedAmount}`, raw: data as Record<string, unknown> };
        }
        return { ok: true, status: "SUCCESSFUL", providerRef: token || undefined, raw: data as Record<string, unknown> };
      }
      if (["001", "003", "005", "007", "900"].includes(result)) {
        // authorized / pending bank / queued / pending split / not paid yet
        return { ok: false, status: "PENDING", providerRef: token || undefined, raw: data as Record<string, unknown> };
      }
      return { ok: false, status: "FAILED", error: `DPO verify ${result}: ${data.ResultExplanation || "unknown"}`, raw: data as Record<string, unknown> };
    } catch (e) {
      return { ok: false, status: "PENDING", error: `DPO verify failed: ${String(e)}` };
    }
  }

  async refund(input: { providerRef: string; amount: number }): Promise<RefundResult> {
    try {
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${this.xmlEsc(this.creds.companyToken)}</CompanyToken>
  <Request>refundToken</Request>
  <TransactionToken>${this.xmlEsc(input.providerRef)}</TransactionToken>
  <refundAmount>${input.amount.toFixed(2)}</refundAmount>
  <refundDetails>Refund via Autoparts.co.zm</refundDetails>
</API3G>`;
      const data = await this.postXml(xml);
      if (data.Result === "000") return { ok: true };
      return { ok: false, error: `DPO refund ${data.Result}: ${data.ResultExplanation || "unknown"}` };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  /**
   * DPO pushes carry no HMAC signature in the documented API. Hardening
   * options when a secret is configured in Admin > Payments > Providers:
   *   - X-DPO-Signature: HMAC-SHA256 hex of the (normalised) body, or
   *   - X-DPO-Signature equal to the shared secret (direct compare).
   * Without a configured secret the push is accepted and every reported
   * success is re-verified server-side via verifyToken (Result 000 +
   * amount cross-check) before any service is activated, so a spoofed
   * push can never confirm a payment by itself.
   */
  async verifyWebhookSignature(rawBody: string, signature: string | null): Promise<boolean> {
    const cfg = await getConfig(this.code);
    const stored = decryptJson<{ webhookSecret?: string }>(cfg?.webhookSecretEnc)?.webhookSecret || process.env.DPO_WEBHOOK_SECRET;
    if (!stored) return true;
    if (!signature) return false;
    const expected = crypto.createHmac("sha256", stored).update(rawBody).digest("hex");
    try {
      if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return true;
    } catch {
      /* fall through to direct compare */
    }
    try {
      return crypto.timingSafeEqual(Buffer.from(stored), Buffer.from(signature));
    } catch {
      return false;
    }
  }
}

// ============================================================
// Adapter factory: returns an adapter ONLY for a provider that is
// enabled, in live mode and fully credentialed - otherwise null. There
// is deliberately no fallback simulator: without live credentials no
// adapter exists and no charge can be initiated at all.
// ============================================================
export async function getAdapter(code: string): Promise<ProviderAdapter | null> {
  if (!(await isProviderLive(code))) return null;
  if (code === "FLUTTERWAVE") {
    const c = await creds(code);
    return new LiveFlutterwave(c.secretKey);
  }
  if (code === "ZYNLEPAY") {
    const c = await creds(code);
    return new LiveZynlePay(c);
  }
  if (code === "DPO") {
    const c = await creds(code);
    return new LiveDPO(c);
  }
  throw new Error(`Unknown payment provider: ${code}`);
}
