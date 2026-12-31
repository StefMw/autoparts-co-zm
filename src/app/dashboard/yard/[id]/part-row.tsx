"use client";

import { useActionState, useTransition } from "react";
import { addDonorPartAction, updateDonorPartAction, deleteDonorPartAction } from "@/app/actions/catalog";
import { ImageUploader } from "@/components/site/image-uploader";
import { Button, Input, Field, Alert } from "@/components/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function PartRow({ donorId, categories }: { donorId: string; categories: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(addDonorPartAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-4">
      {state?.error && <div className="sm:col-span-4"><Alert tone="error">{state.error}</Alert></div>}
      <input type="hidden" name="donorVehicleId" value={donorId} />
      <Field label="Part name" required><Input name="name" placeholder="e.g. Alternator" required /></Field>
      <Field label="Category">
        <select name="categoryId" className="input" defaultValue="">
          <option value="">Uncategorised</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="State">
        <select name="partState" className="input" defaultValue="USED">
          <option value="USED">Used</option>
          <option value="REFURBISHED">Refurbished</option>
          <option value="DAMAGED">Damaged</option>
        </select>
      </Field>
      <Field label="Price (K)" hint="Leave empty for on-request">
        <Input name="price" type="number" min={0} step="0.01" />
      </Field>
      <Field label="Qty"><Input name="qty" type="number" min={1} defaultValue={1} /></Field>
      <Field label="Quality note" className="sm:col-span-2"><Input name="qualityNote" placeholder="e.g. tested working" /></Field>
      <Field label="Photos" className="sm:col-span-4"><ImageUploader max={3} name="images" /></Field>
      <div className="sm:col-span-4"><Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add part"}</Button></div>
    </form>
  );
}

export function PartStatusControl({ partId, status, price, priceOnRequest }: { partId: string; status: string; price: number | null; priceOnRequest: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [val, setVal] = useState(priceOnRequest || price === null ? "" : String(price));

  function update(data: { status?: string; price?: number | null; priceOnRequest?: boolean }) {
    start(async () => {
      await updateDonorPartAction(partId, data as never);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Input
        type="number"
        min={0}
        placeholder="Price"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="h-8 w-24 text-xs"
      />
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => update({ price: val === "" ? null : parseFloat(val), priceOnRequest: val === "" })}>Save price</Button>
      {status !== "SOLD" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => update({ status: "SOLD" })}>Mark sold</Button>}
      {status === "SOLD" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => update({ status: "AVAILABLE" })}>Restore</Button>}
      <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => { if (confirm("Remove this part?")) start(async () => { await deleteDonorPartAction(partId); router.refresh(); }); }}>Delete</Button>
    </div>
  );
}
