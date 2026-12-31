"use client";

import { useActionState } from "react";
import { createFleetRequestAction } from "@/app/actions/business";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";

export function FleetRequestForm({ towns }: { towns: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(createFleetRequestAction, null);
  if (state?.ok) {
    return (
      <Alert tone="success">
        Fleet request {state.ref} submitted. Relevant suppliers have been notified - quotations appear in this list.
      </Alert>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Field label="What does your fleet need?" required hint="e.g. 20x air filters + 20x oil filters for Toyota Hilux 2.5, monthly supply">
        <Input name="title" required minLength={6} />
      </Field>
      <Field label="Details" required hint="Vehicles, quantities, preferred brands, delivery location, contract duration.">
        <Textarea name="description" rows={4} required minLength={15} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Urgency">
          <select name="urgency" className="input" defaultValue="NORMAL">
            <option value="NORMAL">Normal</option>
            <option value="URGENT">Within a week</option>
            <option value="URGENT">Urgent</option>
          </select>
        </Field>
        <Field label="Budget ceiling (K)"><Input name="budgetMax" type="number" min={0} /></Field>
        <Field label="Delivery town" required>
          <select name="townId" className="input" required defaultValue="">
            <option value="" disabled>Select town…</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Post fleet request"}</Button>
    </form>
  );
}
