"use client";

import { useActionState, useMemo, useState, useEffect } from "react";
import { createDonorVehicleAction } from "@/app/actions/catalog";
import { ImageUploader } from "@/components/site/image-uploader";
import { Button, Input, Field, Alert } from "@/components/ui";
import { useRouter } from "next/navigation";

export function DonorForm({ makes }: { makes: { id: string; name: string; models: { id: string; name: string; engines: { id: string; name: string }[] }[] }[] }) {
  const [state, formAction, pending] = useActionState(createDonorVehicleAction, null);
  const router = useRouter();
  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");

  const models = useMemo(() => makes.find((m) => m.id === makeId)?.models || [], [makeId, makes]);
  const engines = useMemo(() => models.find((m) => m.id === modelId)?.engines || [], [modelId, models]);

  useEffect(() => {
    if (state?.ok && state.donorId) {
      router.push(`/dashboard/yard/${state.donorId}`);
    }
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-ink-900">Donor vehicle details</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Make" required>
            <select name="makeId" className="input" value={makeId} onChange={(e) => { setMakeId(e.target.value); setModelId(""); }} required>
              <option value="" disabled>Select make…</option>
              {makes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Model" required>
            <select name="modelId" className="input" value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!makeId} required>
              <option value="">{makeId ? "Select model…" : "Select make first"}</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Year">
            <Input name="year" type="number" min={1950} max={2030} placeholder="e.g. 2016" />
          </Field>
          <Field label="Engine (from list)">
            <select name="engineId" className="input" defaultValue="" disabled={!modelId}>
              <option value="">Not listed / unknown</option>
              {engines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Engine description" hint="If not in the list, e.g. 2.5 D 2KD-FTV">
            <Input name="engineText" />
          </Field>
          <Field label="Transmission">
            <select name="trans" className="input" defaultValue="">
              <option value="">Unknown</option>
              <option value="MANUAL">Manual</option>
              <option value="AUTOMATIC">Automatic</option>
            </select>
          </Field>
          <Field label="Body type"><Input name="bodyType" placeholder="e.g. Double cab" /></Field>
          <Field label="Colour"><Input name="colour" /></Field>
          <Field label="Mileage (km)"><Input name="mileageKm" type="number" min={0} /></Field>
          <Field label="Registration plate" hint="Optional - shown only to verified buyers">
            <Input name="regPlate" />
          </Field>
          <Field label="Last 4 of VIN" hint="Optional, helps buyers match">
            <Input name="vinLast4" maxLength={4} />
          </Field>
          <Field label="Status">
            <select name="status" className="input" defaultValue="IN_YARD">
              <option value="IN_YARD">In yard</option>
              <option value="DISMANTLING">Dismantling</option>
              <option value="STRIPPED">Stripped</option>
            </select>
          </Field>
        </div>
        <Field label="Notes" className="mt-4">
          <Input name="notes" placeholder="e.g. front-end collision, engine runs well" />
        </Field>
        <div className="mt-4">
          <p className="label">Photos of the donor vehicle</p>
          <ImageUploader max={6} name="images" />
        </div>
      </section>

      <section className="card p-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="withChecklist" defaultChecked className="mt-1 h-4 w-4 rounded border-ink-300" />
          <span>
            <span className="text-sm font-semibold text-ink-900">Generate the full parts checklist</span>
            <span className="block text-xs text-ink-500">Creates ~27 trackable components (engine, gearbox, bumpers, doors, lights, alternator, interior, body panels…) that you price and publish individually.</span>
          </span>
        </label>
      </section>

      <div className="flex gap-3">
        <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Register donor vehicle"}</Button>
        <button type="button" onClick={() => router.back()} className="btn-outline btn-lg">Cancel</button>
      </div>
    </form>
  );
}
