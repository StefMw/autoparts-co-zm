"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { submitQuotationAction } from "@/app/actions/requests";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";

export function QuoteDialog({
  requestId,
  refCode,
  title,
}: {
  requestId: string;
  refCode: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function submit(fd: FormData) {
    setError(null);
    start(async () => {
      const res = await submitQuotationAction({
        requestId,
        price: parseFloat(String(fd.get("price") || "0")),
        partState: (fd.get("partState") as never) || undefined,
        partOrigin: (fd.get("partOrigin") as never) || undefined,
        leadTimeDays: parseInt(String(fd.get("leadTimeDays") || ""), 10) || undefined,
        deliveryNote: String(fd.get("deliveryNote") || "") || undefined,
        note: String(fd.get("note") || "") || undefined,
      });
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else setError(res.error || "Could not submit quotation");
    });
  }

  if (!open) {
    return <Button size="sm" onClick={() => setOpen(true)}>Submit quotation</Button>;
  }

  return (
    <div className="w-full rounded-lg border border-ink-200 bg-ink-50 p-4">
      <p className="text-sm font-semibold text-ink-800">Quote for {refCode} - {title.slice(0, 50)}</p>
      <form action={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
        {error && <div className="sm:col-span-2"><Alert tone="error">{error}</Alert></div>}
        <Field label="Price (K)" required>
          <Input name="price" type="number" min={1} step="0.01" required />
        </Field>
        <Field label="Lead time (days)">
          <Input name="leadTimeDays" type="number" min={0} placeholder="e.g. 2" />
        </Field>
        <Field label="Condition">
          <select name="partState" className="input" defaultValue="USED">
            <option value="USED">Used (working)</option>
            <option value="USED">Used</option>
            <option value="REFURBISHED">Refurbished</option>
            <option value="RECONDITIONED">Reconditioned</option>
            <option value="DAMAGED">Damaged / for parts</option>
          </select>
        </Field>
        <Field label="Origin">
          <select name="partOrigin" className="input" defaultValue="EITHER">
            <option value="GENUINE_OEM">Genuine OEM</option>
            <option value="AFTERMARKET">Aftermarket</option>
            <option value="EITHER">Genuine or aftermarket</option>
          </select>
        </Field>
        <Field label="Delivery note">
          <Input name="deliveryNote" placeholder="e.g. Bus courier countrywide, K80" />
        </Field>
        <Field label="Note to buyer">
          <Textarea name="note" rows={2} placeholder="Anything the buyer should know…" />
        </Field>
        <div className="sm:col-span-2 flex gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Send quotation"}</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
      </form>
      <p className="mt-2 text-xs text-ink-400">Responding may use 1 lead credit after your free monthly quota. Buyers see your business name, rating and location with the quote.</p>
    </div>
  );
}
