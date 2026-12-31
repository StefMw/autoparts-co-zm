"use client";

import { useTransition, useState } from "react";
import { Button, Badge, Alert } from "@/components/ui";
import { adminSaveRoutingAction } from "../actions";

const PROVIDER_OPTIONS = [
  ["FLUTTERWAVE", "Flutterwave"],
  ["ZYNLEPAY", "ZynlePay"],
  ["DPO", "DPO Pay (Zambia)"],
];

export function RoutingForm({ method, label, primary, secondary, tertiary, capable }: {
  method: string; label: string; primary: string; secondary: string; tertiary: string; capable: Set<string>;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [p, setP] = useState(primary);
  const [s, setS] = useState(secondary);
  const [t, setT] = useState(tertiary);

  return (
    <form
      action={(fd: FormData) =>
        start(async () => {
          const res = await adminSaveRoutingAction(method, String(fd.get("primary")), String(fd.get("secondary") || ""), String(fd.get("tertiary") || ""));
          setMsg(res.ok ? { tone: "success", text: "Routing saved." } : { tone: "error", text: res.error || "Save failed" });
        })
      }
      className="flex flex-wrap items-center gap-3"
    >
      <div className="min-w-48 flex-1">
        <p className="text-sm font-semibold text-ink-900">{label}</p>
        <div className="mt-1 flex gap-1.5">
          {capable.has(method) ? <Badge tone="green">capability verified</Badge> : <Badge tone="red">no provider supports this</Badge>}
        </div>
      </div>
      <label className="text-xs text-ink-500">Primary
        <select name="primary" value={p} onChange={(e) => setP(e.target.value)} className="input ml-2 w-auto">
          {PROVIDER_OPTIONS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      <label className="text-xs text-ink-500">Secondary
        <select name="secondary" value={s} onChange={(e) => setS(e.target.value)} className="input ml-2 w-auto">
          <option value="">None</option>
          {PROVIDER_OPTIONS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      <label className="text-xs text-ink-500">Tertiary
        <select name="tertiary" value={t} onChange={(e) => setT(e.target.value)} className="input ml-2 w-auto">
          <option value="">None</option>
          {PROVIDER_OPTIONS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
      <Button type="submit" size="sm" disabled={pending}>{pending ? "..." : "Save"}</Button>
      {msg && <div className="w-full"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
    </form>
  );
}
