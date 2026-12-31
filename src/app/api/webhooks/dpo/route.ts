import { NextRequest, NextResponse } from "next/server";
import { processProviderWebhook } from "@/lib/payments";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * DPO Pay (Zambia) webhook receiver - Direct Pay Online push callback.
 *
 * DPO posts the payment notification to this endpoint either as
 * form-encoded fields or as flat XML (<API3G><Tag>value</Tag>...</API3G>).
 * The raw push is normalised into the internal JSON event shape before the
 * shared webhook processor runs, so signature verification, idempotency,
 * amount checks and the mandatory server-side verifyToken double-check all
 * behave exactly like the other providers.
 *
 * Verified push fields (docs.dpopay.com "Push Payments Callback"):
 *   Result, ResultExplanation, TransactionToken, TransactionRef,
 *   TransactionAmount, TransactionCurrency, TransactionApproval, AccRef...
 * createToken echoes CompanyRef on the redirect; some deployments include
 * it in the push, so it is used when present.
 */

function xmlTags(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /<([A-Za-z][A-Za-z0-9_]*)>\s*([^<]*?)\s*<\/\1>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) out[m[1]] = m[2];
  return out;
}

/** DPO result codes -> internal webhook status vocabulary. */
function mapResult(result: string): string {
  if (result === "000") return "successful";
  if (["001", "003", "005", "007", "900"].includes(result)) return "pending";
  if (["901", "902", "903", "904", "950"].includes(result)) return "failed";
  if (/successful|paid|approved/i.test(result)) return "successful";
  if (/fail|declin|cancel|error/i.test(result)) return "failed";
  return "pending";
}

function buildInternalEvent(f: Record<string, string>): { body: string; event: string } {
  const result = String(f.Result || f.result || f.TXNSTATUS || f.Status || f.status || "");
  const status = mapResult(result);
  const token = f.TransactionToken || f.transactionToken || f.TransToken || f.token || "";
  const txnId = f.TXNID || f.TransactionRef || f.TransID || f.transaction_id || "";
  const companyRef = f.CompanyRef || f.companyRef || f.CompanyRefOptional || f.reference || "";
  const amountRaw = f.TransactionAmount || f.amount || f.PaymentAmount || "";
  const currency = f.TransactionCurrency || f.CCY || f.currency || "";
  const amount = amountRaw === "" ? undefined : Number(amountRaw);
  const data: Record<string, unknown> = {
    provider_ref: token || txnId || companyRef || "",
    tx_ref: companyRef || "",
    transaction_id: txnId || "",
    transaction_token: token,
    status,
    provider: "DPO",
  };
  if (amount != null && Number.isFinite(amount)) data.amount = amount;
  if (currency) data.currency = String(currency).toUpperCase();
  const eventId = `dpo-${txnId || token || "unknown"}-${result || status}`;
  return {
    body: JSON.stringify({ event: "charge.completed", event_id: eventId, data }),
    event: "charge.completed",
  };
}

function normalizeDpoPush(raw: string, contentType: string | null): { body: string; event: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // 1. Already-internal JSON (integration tests): the
  //    exact bytes must pass through untouched so HMAC checks still match.
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && parsed.data && typeof parsed.data === "object") {
        return { body: raw, event: String(parsed.event || "charge.completed") };
      }
    } catch {
      /* fall through */
    }
    return null;
  }
  // 2. Form-encoded push
  if (contentType?.includes("application/x-www-form-urlencoded") || (!trimmed.startsWith("<") && trimmed.includes("="))) {
    const fields: Record<string, string> = {};
    for (const [k, v] of new URLSearchParams(trimmed)) fields[k] = v;
    return buildInternalEvent(fields);
  }
  // 3. XML push
  if (trimmed.startsWith("<")) return buildInternalEvent(xmlTags(trimmed));
  return null;
}

export async function POST(req: NextRequest) {
  const rl = rateLimit(`hook-dpo:${clientIp(req)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  const raw = await req.text();
  const contentType = req.headers.get("content-type");
  const normalized = normalizeDpoPush(raw, contentType);
  if (!normalized) {
    return NextResponse.json({ error: "Unsupported payload format" }, { status: 400 });
  }
  const signature = req.headers.get("x-dpo-signature") || req.headers.get("x-signature");
  const result = await processProviderWebhook("DPO", normalized.body, signature, normalized.event);
  if (!result.ok && result.status === 401) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }
  return NextResponse.json({ received: true, duplicate: result.duplicate || false });
}
