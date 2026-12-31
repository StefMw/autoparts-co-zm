"use client";

import { useTransition, useState } from "react";
import { Button, Input } from "@/components/ui";
import { adminInitiateRefundAction } from "../actions";

export function RefundForm({ paymentId, max }: { paymentId: string; max: number }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) {
    return <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Refund</Button>;
  }
  return (
    <form
      className="flex items-center gap-2"
      action={(fd: FormData) =>
        start(async () => {
          const res = await adminInitiateRefundAction(paymentId, parseFloat(String(fd.get("amount")) || "0"), String(fd.get("reason") || ""));
          setMsg(res.ok ? "Refund processed" : res.error || "Refund failed");
        })
      }
    >
      <Input name="amount" type="number" step="0.01" max={max} placeholder={`${max}`} className="w-28" required />
      <Input name="reason" placeholder="Reason" className="w-40" />
      <Button size="sm" type="submit" disabled={pending}>{pending ? "..." : "Confirm"}</Button>
      {msg && <span className="text-xs text-ink-500">{msg}</span>}
    </form>
  );
}
