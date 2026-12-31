"use client";

import { useTransition, useState } from "react";
import { Button, Badge, Input } from "@/components/ui";
import { adminSavePurposeSettingsAction } from "../actions";

export function PurposeForm({
  purpose, methods, minAmount, maxAmount, expiryMinutes, autoFailover, options,
}: {
  purpose: string;
  methods: string[];
  minAmount: number;
  maxAmount: number;
  expiryMinutes: number;
  autoFailover: boolean;
  options: [string, string][];
}) {
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState<string[]>(methods);
  const [msg, setMsg] = useState<string | null>(null);

  const toggle = (m: string) => setSelected((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));

  return (
    <form
      action={(fd: FormData) =>
        start(async () => {
          const res = await adminSavePurposeSettingsAction({
            purpose,
            enabledMethods: selected,
            minAmount: parseFloat(String(fd.get("minAmount") || "0")) || undefined,
            maxAmount: parseFloat(String(fd.get("maxAmount") || "0")) || undefined,
            expiryMinutes: parseInt(String(fd.get("expiryMinutes") || "0"), 10) || undefined,
            autoFailover: fd.get("autoFailover") === "on",
          });
          setMsg(res.ok ? "Saved" : res.error || "Save failed");
        })
      }
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold text-ink-900">{purpose.replaceAll("_", " ").toLowerCase()}</h3>
        {msg && <Badge tone={msg === "Saved" ? "green" : "red"}>{msg}</Badge>}
      </div>
      <div className="flex flex-wrap gap-3">
        {options.map(([code, label]) => (
          <label key={code} className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={selected.includes(code)} onChange={() => toggle(code)} className="h-4 w-4 accent-orange-600" /> {label}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-ink-500">Min K<Input name="minAmount" type="number" step="1" defaultValue={minAmount} className="ml-1 w-24" /></label>
        <label className="text-xs text-ink-500">Max K<Input name="maxAmount" type="number" step="100" defaultValue={maxAmount} className="ml-1 w-28" /></label>
        <label className="text-xs text-ink-500">Expiry min<Input name="expiryMinutes" type="number" defaultValue={expiryMinutes} className="ml-1 w-16" /></label>
        <label className="flex items-center gap-2 text-xs text-ink-600">
          <input type="checkbox" name="autoFailover" defaultChecked={autoFailover} className="h-4 w-4 accent-orange-600" /> failover
        </label>
        <Button size="sm" type="submit" disabled={pending}>{pending ? "..." : "Save"}</Button>
      </div>
    </form>
  );
}
