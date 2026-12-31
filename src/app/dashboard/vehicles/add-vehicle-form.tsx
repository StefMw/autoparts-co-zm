"use client";

import { useActionState, useMemo, useState } from "react";
import { addUserVehicleAction } from "@/app/actions/billing";
import { Button, Input, Field, Alert, Card } from "@/components/ui";

export function AddVehicleForm({
  makes,
}: {
  makes?: { id: string; name: string; models: { id: string; name: string; engines: { id: string; name: string }[] }[] }[];
}) {
  const [state, formAction, pending] = useActionState(addUserVehicleAction, null);
  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");

  const models = useMemo(() => makes?.find((m) => m.id === makeId)?.models || [], [makeId, makes]);
  const engines = useMemo(() => models.find((m) => m.id === modelId)?.engines || [], [modelId, models]);

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Add a vehicle</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-3">
        {state?.error && <div className="sm:col-span-3"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-3"><Alert tone="success">Vehicle saved to your garage.</Alert></div>}
        <Field label="Make" required>
          <select name="makeId" className="input" value={makeId} onChange={(e) => { setMakeId(e.target.value); setModelId(""); }} required>
            <option value="" disabled>Select make…</option>
            {(makes || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Model" required>
          <select name="modelId" className="input" value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!makeId} required>
            <option value="">{makeId ? "Select model…" : "Select make first"}</option>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Engine">
          <select name="engineId" className="input" defaultValue="" disabled={!modelId}>
            <option value="">Unknown</option>
            {engines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </Field>
        <Field label="Year"><Input name="year" type="number" min={1950} max={2030} /></Field>
        <Field label="Registration plate"><Input name="regPlate" placeholder="e.g. BAV 1234" /></Field>
        <Field label="Nickname"><Input name="nickname" placeholder="e.g. My Hilux" /></Field>
        <div className="sm:col-span-3"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Add vehicle"}</Button></div>
      </form>
    </Card>
  );
}
