"use client";

import { useState, useTransition } from "react";
import { HandCoins } from "lucide-react";
import { submitOfferAction } from "@/app/actions/offers";
import { Alert } from "@/components/ui";

export function OfferForm({ productId, price, defaultOpen = false }: { productId: string; price: number; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [amount, setAmount] = useState(String(Math.round(price * 0.85)));
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<{ ok?: boolean; error?: string } | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await submitOfferAction(productId, Number(amount), msg.trim() || undefined);
      setResult(res);
      if (res.ok) setOpen(false);
    });
  }

  if (!open) {
    return (
      <button className="btn-outline w-full" onClick={() => setOpen(true)}>
        <HandCoins size={16} /> Make an offer
      </button>
    );
  }

  return (
    <div className="space-y-2">
      {result?.error && <Alert tone="error">{result.error}</Alert>}
      {result?.ok && <Alert tone="success">Offer submitted - the seller has been notified.</Alert>}
      <input className="input" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Your offer in Kwacha" />
      <input className="input" placeholder="Message (optional)" value={msg} onChange={(e) => setMsg(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        <button className="btn-primary" onClick={submit} disabled={pending}>{pending ? "Sending…" : "Send offer"}</button>
      </div>
    </div>
  );
}
