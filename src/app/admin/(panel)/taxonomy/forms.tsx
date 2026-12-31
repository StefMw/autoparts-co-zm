"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminCreateCategoryAction, adminToggleCategoryAction, adminCreateTownAction, adminCreateVehicleMakeAction, adminCreateVehicleModelAction } from "../actions";
import { Button, Input, Field, Alert } from "@/components/ui";
import { useActionState } from "react";
import { useState } from "react";

export function CategoryForm({ parents }: { parents: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(adminCreateCategoryAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-4">
      {state?.error && <div className="sm:col-span-4"><Alert tone="error">{state.error}</Alert></div>}
      {state?.ok && <div className="sm:col-span-4"><Alert tone="success">Category created.</Alert></div>}
      <Field label="Name" required><Input name="name" required placeholder="e.g. Hybrid Parts" /></Field>
      <Field label="Slug" required><Input name="slug" required placeholder="e.g. hybrid-parts" pattern="[a-z0-9-]+" /></Field>
      <Field label="Parent" hint="Empty = top level">
        <select name="parentId" className="input" defaultValue="">
          <option value="">Top level</option>
          {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <Field label="Icon" hint="Emoji shown on home"><Input name="icon" placeholder="🔧" /></Field>
      <div className="sm:col-span-4"><Button type="submit" size="sm" disabled={pending}>{pending ? "Creating…" : "Create category"}</Button></div>
    </form>
  );
}

export function CategoryToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { await adminToggleCategoryAction(id, !active); router.refresh(); })}>
      {active ? "Disable" : "Enable"}
    </Button>
  );
}

export function TownForm({ districts }: { districts: { id: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(adminCreateTownAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-3">
      {state?.error && <div className="sm:col-span-3"><Alert tone="error">{state.error}</Alert></div>}
      {state?.ok && <div className="sm:col-span-3"><Alert tone="success">Town added.</Alert></div>}
      <Field label="Town name" required><Input name="name" required /></Field>
      <Field label="District" required>
        <select name="districtId" className="input" required defaultValue="">
          <option value="" disabled>Select district…</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      </Field>
      <Field label="Aliases" hint="Alternate spellings, comma separated"><Input name="aliases" /></Field>
      <div className="sm:col-span-3"><Button type="submit" size="sm" disabled={pending}>{pending ? "Adding…" : "Add town"}</Button></div>
    </form>
  );
}

export function MakeForm() {
  const [state, formAction, pending] = useActionState(adminCreateVehicleMakeAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-3">
      {state?.error && <div className="sm:col-span-3"><Alert tone="error">{state.error}</Alert></div>}
      {state?.ok && <div className="sm:col-span-3"><Alert tone="success">Make added.</Alert></div>}
      <Field label="Make name" required><Input name="name" required placeholder="e.g. SsangYong" /></Field>
      <Field label="Slug" required><Input name="slug" required placeholder="ssangyong" pattern="[a-z0-9-]+" /></Field>
      <Field label="Kind">
        <select name="kind" className="input" defaultValue="car">
          <option value="car">Car / LDV</option>
          <option value="truck">Truck / bus</option>
          <option value="moto">Motorcycle</option>
          <option value="agri">Agricultural</option>
        </select>
      </Field>
      <div className="sm:col-span-3"><Button type="submit" size="sm" disabled={pending}>{pending ? "Adding…" : "Add make"}</Button></div>
    </form>
  );
}

export function ModelForm({ makes }: { makes: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(adminCreateVehicleModelAction, null);
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-5">
      {state?.error && <div className="sm:col-span-5"><Alert tone="error">{state.error}</Alert></div>}
      {state?.ok && <div className="sm:col-span-5"><Alert tone="success">Model added.</Alert></div>}
      <Field label="Make" required>
        <select name="makeId" className="input" required defaultValue="">
          <option value="" disabled>Select…</option>
          {makes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </Field>
      <Field label="Model name" required><Input name="name" required placeholder="e.g. Hilux" /></Field>
      <Field label="Year from"><Input name="yearFrom" type="number" min={1950} max={2030} /></Field>
      <Field label="Year to"><Input name="yearTo" type="number" min={1950} max={2030} /></Field>
      <Field label="Body type"><Input name="bodyType" placeholder="e.g. Double cab" /></Field>
      <div className="sm:col-span-5"><Button type="submit" size="sm" disabled={pending}>{pending ? "Adding…" : "Add model"}</Button></div>
    </form>
  );
}
