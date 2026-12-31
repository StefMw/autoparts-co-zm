"use client";

import { useTransition, useState } from "react";
import { Button, Input, Badge } from "@/components/ui";
import { adminSaveFeePolicyAction } from "../actions";

export function FeeForm({ purpose, percent, fixed, whoPays, methods }: {
  purpose: string; percent: number; fixed: number; whoPays: "customer" | "platform"; methods: string;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <form
      action={(fd: FormData) =>
        start(async () => {
          const res = await adminSaveFeePolicyAction({
            purpose,
            percent: parseFloat(String(fd.get("percent") || "0")),
            fixed: parseFloat(String(fd.get("fixed") || "0")),
            whoPays: String(fd.get("whoPays")) === "customer" ? "customer" : "platform",
          });
          setMsg(res.ok ? "Fee policy saved" : res.error || "Save failed");
        })
      }
      className="flex flex-wrap items-center gap-3"
    >
      <div className="min-w-44 flex-1">
        <p className="text-sm font-semibold text-ink-900">{purpose.replaceAll("_", " ").toLowerCase()}</p>
        <p className="text-xs text-ink-400">{methods}</p>
      </div>
      <label className="text-xs text-ink-500">Percent %<Input name="percent" type="number" step="0.1" defaultValue={percent} className="ml-2 w-20" /></label>
      <label className="text-xs text-ink-500">Fixed K<Input name="fixed" type="number" step="0.5" defaultValue={fixed} className="ml-2 w-20" /></label>
      <label className="text-xs text-ink-500">Paid by
        <select name="whoPays" defaultValue={whoPays} className="input ml-2 w-auto">
          <option value="platform">Platform</option>
          <option value="customer">Customer</option>
        </select>
      </label>
      <Button size="sm" type="submit" disabled={pending}>{pending ? "..." : "Save"}</Button>
      {msg && <Badge tone={msg === "Fee policy saved" ? "green" : "red"}>{msg}</Badge>}
    </form>
  );
}
