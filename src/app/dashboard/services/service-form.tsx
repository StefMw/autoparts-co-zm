"use client";

import { useActionState } from "react";
import { saveServiceAction } from "@/app/actions/catalog";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";

export function ServiceForm({ serviceCategories }: { serviceCategories: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(saveServiceAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-3">
      {state?.error && <div className="sm:col-span-3"><Alert tone="error">{state.error}</Alert></div>}
      {state?.ok && <div className="sm:col-span-3"><Alert tone="success">Service saved.</Alert></div>}
      <Field label="Service name" required><Input name="name" required placeholder="e.g. Full service - oil & filters" /></Field>
      <Field label="Category" required>
        <select name="categoryId" className="input" required defaultValue="">
          <option value="" disabled>Select…</option>
          {serviceCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Pricing">
        <select name="priceType" className="input" defaultValue="QUOTE">
          <option value="QUOTE">Quote on request</option>
          <option value="FIXED">Fixed price</option>
          <option value="FROM">Price from</option>
        </select>
      </Field>
      <Field label="Fixed price (K)" hint="If pricing is fixed"><Input name="priceFixed" type="number" min={0} step="0.01" /></Field>
      <Field label="Price from (K)" hint="If pricing starts at"><Input name="priceFrom" type="number" min={0} step="0.01" /></Field>
      <Field label="Duration (minutes)"><Input name="durationMins" type="number" min={15} step={15} placeholder="e.g. 60" /></Field>
      <Field label="Location">
        <select name="locationType" className="input" defaultValue="WORKSHOP">
          <option value="WORKSHOP">At workshop</option>
          <option value="MOBILE">Mobile (we come to you)</option>
          <option value="BOTH">Both</option>
        </select>
      </Field>
      <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={2} placeholder="What's included…" /></Field>
      <div className="sm:col-span-3"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Add service"}</Button></div>
    </form>
  );
}
