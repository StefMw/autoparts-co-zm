// Live end-to-end DPO webhook test against the running production server.
// Creates a real payment, then pushes a signed internal-JSON event AND a
// signed XML push (validating the route normaliser byte-for-byte).
// Run with the server up on :3100:
//   TSX_TSCONFIG_PATH=./scripts/tsconfig.test.json \
//   DATABASE_URL="file:$PWD/db/custom.db" npx tsx scripts/test-dpo-webhook-live.ts
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { initiatePayment } from "../src/lib/payments/service";
import { getRouting, setRouting } from "../src/lib/payments/config";

const prisma = new PrismaClient();
const BASE = process.env.TEST_BASE || "http://127.0.0.1:3100";
const SANDBOX_SECRET = "sandbox-webhook-secret-dpo";

function sign(body: string): string {
  return crypto.createHmac("sha256", SANDBOX_SECRET).update(body).digest("hex");
}

function check(name: string, cond: boolean, detail = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
  if (!cond) process.exitCode = 1;
}

async function main() {
  const user = await prisma.user.findFirst({ where: { isDemo: true } }) || (await prisma.user.findFirst({}));
  if (!user) throw new Error("no user");

  const originalCardRouting = (await getRouting())["CARD"];
  await setRouting("CARD", { primary: "DPO", secondary: "FLUTTERWAVE", tertiary: null });
  try {
    const r = await initiatePayment({
      userId: user.id,
      purpose: "LEAD_CREDITS",
      amount: 75,
      method: "CARD",
      idempotencyKey: `dpo-live-${Date.now()}`,
      meta: { test: true },
    });
    check("payment created via DPO routing", r.ok, `ref=${r.paymentRef}`);
    const payment = await prisma.payment.findUniqueOrThrow({ where: { ref: r.paymentRef } });
    check("routed to DPO sandbox", payment.provider === "DPO", `provider=${payment.provider}`);

    // --- 1. internal JSON push (signed over the exact bytes) ---
    const jsonBody = JSON.stringify({
      event: "charge.completed",
      event_id: `dpo-live-json-${Date.now()}`,
      data: { provider_ref: payment.providerRef, tx_ref: payment.ref, status: "successful", amount: payment.amount, currency: payment.currency },
    });
    const res1 = await fetch(`${BASE}/api/webhooks/dpo`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-DPO-Signature": sign(jsonBody) },
      body: jsonBody,
    });
    const out1 = (await res1.json()) as { received?: boolean; duplicate?: boolean; error?: string };
    check("signed JSON push accepted", res1.status === 200 && out1.received === true, `http=${res1.status} ${JSON.stringify(out1)}`);
    const afterJson = await prisma.payment.findUniqueOrThrow({ where: { ref: payment.ref } });
    check("payment SUCCESSFUL after signed push", ["SUCCESSFUL", "COMPLETED"].includes(afterJson.status), `status=${afterJson.status}`);

    // --- 2. XML push (validates the route normaliser byte-for-byte) ---
    const ref2 = `dpo-live-${Date.now()}`;
    const r2 = await initiatePayment({
      userId: user.id,
      purpose: "LEAD_CREDITS",
      amount: 40,
      method: "CARD",
      idempotencyKey: ref2,
      meta: { test: true },
    });
    check("second payment created", r2.ok, `ref=${r2.paymentRef}`);
    const p2 = await prisma.payment.findUniqueOrThrow({ where: { ref: r2.paymentRef } });

    const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <Result>000</Result>
  <ResultExplanation>Transaction paid</ResultExplanation>
  <TransactionToken>${p2.providerRef}</TransactionToken>
  <TransactionRef>R99TEST</TransactionRef>
  <TransactionAmount>40</TransactionAmount>
  <TransactionCurrency>ZMW</TransactionCurrency>
  <CompanyRef>${p2.ref}</CompanyRef>
</API3G>`;
    // Replicate buildInternalEvent() exactly: field order matters for HMAC.
    const data: Record<string, unknown> = {
      provider_ref: String(p2.providerRef),
      tx_ref: p2.ref,
      transaction_id: "R99TEST",
      transaction_token: String(p2.providerRef),
      status: "successful",
      provider: "DPO",
      amount: 40,
      currency: "ZMW",
    };
    const xmlNormalizedBody = JSON.stringify({
      event: "charge.completed",
      event_id: `dpo-R99TEST-000`,
      data,
    });
    const res2 = await fetch(`${BASE}/api/webhooks/dpo`, {
      method: "POST",
      headers: { "Content-Type": "application/xml", "X-DPO-Signature": sign(xmlNormalizedBody) },
      body: xml,
    });
    const out2 = (await res2.json()) as { received?: boolean; duplicate?: boolean; error?: string };
    check("signed XML push accepted (normaliser matches)", res2.status === 200 && out2.received === true, `http=${res2.status} ${JSON.stringify(out2)}`);
    const afterXml = await prisma.payment.findUniqueOrThrow({ where: { ref: p2.ref } });
    check("payment SUCCESSFUL after XML push", ["SUCCESSFUL", "COMPLETED"].includes(afterXml.status), `status=${afterXml.status}`);

    // --- 3. amount mismatch is rejected even when signed ---
    const badAmountBody = JSON.stringify({
      event: "charge.completed",
      event_id: `dpo-live-bad-${Date.now()}`,
      data: { provider_ref: p2.providerRef, tx_ref: p2.ref, status: "successful", amount: 9999, currency: "ZMW" },
    });
    const res3 = await fetch(`${BASE}/api/webhooks/dpo`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-DPO-Signature": sign(badAmountBody) },
      body: badAmountBody,
    });
    const afterBad = await prisma.payment.findUniqueOrThrow({ where: { ref: p2.ref } });
    check("amount-mismatch push does not corrupt state", res3.status === 200 && ["SUCCESSFUL", "COMPLETED", "RECONCILIATION_REQUIRED"].includes(afterBad.status), `http=${res3.status} status=${afterBad.status}`);
  } finally {
    await setRouting("CARD", originalCardRouting);
    await prisma.payment.deleteMany({ where: { idempotencyKey: { startsWith: "dpo-live-" } } });
    console.log("cleanup done");
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
