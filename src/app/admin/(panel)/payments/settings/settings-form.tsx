"use client";

import { useTransition, useState } from "react";
import { Button, Card, Alert, Field, Input } from "@/components/ui";
import { adminSavePaymentSettingsAction } from "../actions";
import type { GlobalPaymentSettings } from "@/lib/payments/config";

export function SettingsForm({ global }: { global: GlobalPaymentSettings }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-ink-900">Global rules</h2>
      {msg && <div className="mt-2"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <form
        action={(fd: FormData) =>
          start(async () => {
            const res = await adminSavePaymentSettingsAction({
              minAmount: parseFloat(String(fd.get("minAmount") || "1")),
              maxAmount: parseFloat(String(fd.get("maxAmount") || "200000")),
              expiryMinutes: parseInt(String(fd.get("expiryMinutes") || "60"), 10),
              autoFailover: fd.get("autoFailover") === "on",
              retryMax: parseInt(String(fd.get("retryMax") || "3"), 10),
              feePercent: parseFloat(String(fd.get("feePercent") || "0")),
              feeFixed: parseFloat(String(fd.get("feeFixed") || "0")),
              whoPaysFees: String(fd.get("whoPaysFees")) === "customer" ? "customer" : "platform",
            });
            setMsg(res.ok ? { tone: "success", text: "Payment settings saved." } : { tone: "error", text: res.error || "Save failed" });
          })
        }
        className="mt-4 grid gap-4 sm:grid-cols-2"
      >
        <Field label="Minimum transaction (K)"><Input name="minAmount" type="number" step="1" defaultValue={global.minAmount} /></Field>
        <Field label="Maximum transaction (K)"><Input name="maxAmount" type="number" step="100" defaultValue={global.maxAmount} /></Field>
        <Field label="Payment expiry (minutes)" hint="Unpaid checkouts expire after this window and are marked EXPIRED."><Input name="expiryMinutes" type="number" defaultValue={global.expiryMinutes} /></Field>
        <Field label="Retry policy (max attempts)" hint="Applies to failover chain length guard rails."><Input name="retryMax" type="number" defaultValue={global.retryMax} /></Field>
        <Field label="Default fee: percent %"><Input name="feePercent" type="number" step="0.1" defaultValue={global.fee.percent} /></Field>
        <Field label="Default fee: fixed K"><Input name="feeFixed" type="number" step="0.5" defaultValue={global.fee.fixed} /></Field>
        <Field label="Who pays transaction fees">
          <select name="whoPaysFees" defaultValue={global.fee.whoPays} className="input w-auto">
            <option value="platform">Platform absorbs</option>
            <option value="customer">Passed to customer</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end text-sm font-medium text-ink-800">
          <input type="checkbox" name="autoFailover" defaultChecked={global.autoFailover} className="h-4 w-4 accent-orange-600" /> Automatic provider failover
        </label>
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save global settings"}</Button></div>
      </form>
    </Card>
  );
}
