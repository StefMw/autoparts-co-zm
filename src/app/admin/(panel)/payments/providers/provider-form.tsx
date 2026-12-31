"use client";

import { useTransition, useState } from "react";
import { Button, Card, Alert, Field, Input, Badge } from "@/components/ui";
import { adminSaveProviderAction, adminProviderHealthDrillAction } from "../actions";

const METHODS = [
  ["AIRTEL_MONEY", "Airtel Money"],
  ["MTN_MOMO", "MTN Mobile Money"],
  ["ZAMTEL_KWACHA", "Zamtel Kwacha"],
  ["CARD", "Visa / Mastercard"],
];

export function ProviderForm({
  code, name, enabled, mode, supported, isDown, flutterwave, dpo,
}: {
  code: string; name: string; enabled: boolean; mode: "test" | "live"; supported: string[]; isDown: boolean; flutterwave: boolean; dpo: boolean;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [isEnabled, setIsEnabled] = useState(enabled);
  const [isTest, setIsTest] = useState(mode === "test");
  const [methods, setMethods] = useState<string[]>(supported);

  const toggleMethod = (m: string) => setMethods((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));

  return (
    <Card className="border border-ink-100 bg-ink-50/40 p-4">
      {msg && <div className="mb-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <form
        action={(fd: FormData) =>
          start(async () => {
            const res = await adminSaveProviderAction({
              code,
              enabled: fd.get("enabled") === "on",
              mode: fd.get("mode") === "live" ? "live" : "test",
              publicKey: String(fd.get("publicKey") || "") || undefined,
              secretKey: String(fd.get("secretKey") || "") || undefined,
              encryptionKey: String(fd.get("encryptionKey") || "") || undefined,
              apiKey: String(fd.get("apiKey") || "") || undefined,
              merchantId: String(fd.get("merchantId") || "") || undefined,
              apiEndpoint: String(fd.get("apiEndpoint") || "") || undefined,
              companyToken: String(fd.get("companyToken") || "") || undefined,
              serviceType: String(fd.get("serviceType") || "") || undefined,
              webhookSecret: String(fd.get("webhookSecret") || "") || undefined,
              supportedMethods: methods,
            });
            setMsg(res.ok ? { tone: "success", text: `${name} configuration saved. Secrets are encrypted at rest (AES-256-GCM).` } : { tone: "error", text: res.error || "Save failed" });
          })
        }
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm font-medium text-ink-800">
            <input type="checkbox" name="enabled" defaultChecked={isEnabled} onChange={(e) => setIsEnabled(e.currentTarget.checked)} className="h-4 w-4 accent-orange-600" /> Provider enabled
          </label>
          <label className="flex items-center gap-2 text-sm text-ink-800">
            <input type="radio" name="mode" value="test" defaultChecked={isTest} onChange={() => setIsTest(true)} className="accent-orange-600" /> Test mode (no real charges)
            <input type="radio" name="mode" value="live" defaultChecked={!isTest} onChange={() => setIsTest(false)} className="ml-3 accent-orange-600" /> Live
          </label>
        </div>

        {flutterwave ? (
          <>
            <Field label="Public key"><Input name="publicKey" placeholder="FLWPUBK-... (blank = keep existing)" autoComplete="off" /></Field>
            <Field label="Secret key"><Input name="secretKey" type="password" placeholder="FLWSECK-... (blank = keep existing)" autoComplete="new-password" /></Field>
            <Field label="Encryption key (optional)"><Input name="encryptionKey" type="password" placeholder="FLWSECK_TEST... (blank = keep existing)" autoComplete="new-password" /></Field>
            <Field label="Webhook secret hash"><Input name="webhookSecret" type="password" placeholder="verif-hash secret (blank = keep existing)" autoComplete="new-password" /></Field>
          </>
        ) : dpo ? (
          <>
            <Field label="Company token"><Input name="companyToken" type="password" placeholder="DPO company token UUID (blank = keep existing)" autoComplete="new-password" /></Field>
            <Field label="Service type"><Input name="serviceType" placeholder="DPO service type number, e.g. 55575 (blank = keep existing)" autoComplete="off" /></Field>
            <Field label="API endpoint"><Input name="apiEndpoint" placeholder="https://secure.3gdirectpay.com/API/v6/ (blank = keep existing)" /></Field>
            <Field label="Webhook secret (optional)"><Input name="webhookSecret" type="password" placeholder="HMAC secret for X-DPO-Signature (blank = keep existing)" autoComplete="new-password" /></Field>
            <p className="sm:col-span-2 text-xs text-ink-500">
              DPO Pay (Direct Pay Online) processes Visa/Mastercard and Zambia mobile money on a hosted checkout
              (secure.3gdirectpay.com/payv2.php). Point the DPO dashboard push URL to <b>/api/webhooks/dpo</b>.
              Pushes carry no HMAC signature; every reported success is re-verified server-side (verifyToken + amount
              cross-check) before any service is activated.
            </p>
          </>
        ) : (
          <>
            <Field label="Merchant ID / account identifier"><Input name="merchantId" placeholder="Zynle merchant ID (blank = keep existing)" autoComplete="off" /></Field>
            <Field label="API key"><Input name="apiKey" type="password" placeholder="ZynlePay API key (blank = keep existing)" autoComplete="new-password" /></Field>
            <Field label="API endpoint"><Input name="apiEndpoint" placeholder="https://api.zynlepay.com/v1 (blank = keep existing)" /></Field>
            <Field label="Webhook secret"><Input name="webhookSecret" type="password" placeholder="HMAC secret (blank = keep existing)" autoComplete="new-password" /></Field>
          </>
        )}

        <Field label="Enabled payment methods" className="sm:col-span-2" hint="Only methods with at least one capable enabled provider are shown to customers.">
          <div className="flex flex-wrap gap-3">
            {METHODS.map(([code, label]) => (
              <label key={code} className="flex items-center gap-2 text-sm text-ink-700">
                <input type="checkbox" checked={methods.includes(code)} onChange={() => toggleMethod(code)} className="h-4 w-4 accent-orange-600" /> {label}
              </label>
            ))}
          </div>
        </Field>

        <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save provider"}</Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await adminProviderHealthDrillAction(code, !isDown);
                if (res.ok) window.location.reload();
              })
            }
          >
            {isDown ? "Mark available (end drill)" : "Mark unavailable (health drill)"}
          </Button>
          <Badge tone="blue">webhook: /api/webhooks/{code.toLowerCase()}</Badge>
        </div>
      </form>
    </Card>
  );
}
