"use client";

import { useActionState, useState, useMemo } from "react";
import { submitPartsRequestAction } from "@/app/actions/requests";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";

interface Option { id: string; name: string; }
interface ModelOption extends Option { engines: Option[]; }

export function RequestPartForm({
  categories, makes, towns, isLoggedIn,
  prefillPart, prefillYardName, prefillMakeName, prefillModelName,
}: {
  categories: Option[];
  makes: { id: string; name: string; models: ModelOption[] }[];
  towns: Option[];
  isLoggedIn: boolean;
  prefillPart?: string;
  prefillYardName?: string;
  prefillMakeName?: string;
  prefillModelName?: string;
}) {
  const [state, formAction, pending] = useActionState(submitPartsRequestAction, null);
  const [type, setType] = useState<"PART" | "SERVICE" | "FLEET">("PART");
  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");
  const [engineId, setEngineId] = useState("");

  const models = useMemo(() => makes.find((m) => m.id === makeId)?.models ?? [], [makeId, makes]);
  const engines = useMemo(() => models.find((m) => m.id === modelId)?.engines ?? [], [modelId, models]);

  if (state?.ok) {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          <b>Request {state.ref} submitted.</b> Relevant suppliers and breaking yards have been notified - quotations
          will appear in your dashboard, usually within hours.
        </Alert>
        <div className="flex gap-2">
          <a href="/dashboard/requests" className="btn-primary">View my requests</a>
          <a href="/spare-parts" className="btn-outline">Browse listings meanwhile</a>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {!isLoggedIn && (
        <Alert tone="info">
          You need a free account to submit a request so suppliers can respond securely.{" "}
          <a href="/register" className="font-medium underline">Register</a> or{" "}
          <a href="/login?next=/request-a-part" className="font-medium underline">log in</a>.
        </Alert>
      )}

      <div>
        <label className="label">What do you need?</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { v: "PART", label: "A spare part", icon: "🔧" },
            { v: "SERVICE", label: "A repair / service", icon: "🛠️" },
            { v: "FLEET", label: "Fleet / bulk supply", icon: "🚚" },
          ].map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setType(o.v as typeof type)}
              className={`rounded-lg border p-3 text-center text-sm font-medium transition ${type === o.v ? "border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-600" : "border-ink-200 bg-white text-ink-700 hover:border-ink-300"}`}
              aria-pressed={type === o.v}
            >
              <span className="block text-xl">{o.icon}</span>
              {o.label}
            </button>
          ))}
        </div>
        <input type="hidden" name="type" value={type} />
      </div>

      <Field label={type === "FLEET" ? "Summary of what your fleet needs" : "What part / service do you need?"} required>
        <Input name="title" defaultValue={prefillPart ? `${prefillPart}${prefillMakeName ? ` for ${prefillMakeName}${prefillModelName ? ` ${prefillModelName}` : ""}` : ""}` : undefined} placeholder={type === "FLEET" ? "e.g. Service parts for 12 Toyota Hilux - filters, pads, oils" : "e.g. Front bumper for Toyota Hilux 2016"} required minLength={6} />
      </Field>

      <Field label="Details" required hint="Include the part number or OEM number if you have it, quantities, and any deadline.">
        <Textarea name="description" rows={5} placeholder="Describe the part, the vehicle, and anything suppliers should know…" required minLength={15} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" hint="Optional but helps routing">
          <select name="categoryId" className="input" defaultValue="">
            <option value="">Auto-detect</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        {type !== "FLEET" ? (
          <Field label="Urgency">
            <select name="urgency" className="input" defaultValue="NORMAL">
              <option value="NORMAL">Normal</option>
              <option value="URGENT">Urgent - vehicle off the road</option>
            </select>
          </Field>
        ) : (
          <Field label="Fleet size" hint="Number of vehicles">
            <Input name="fleetSize" type="number" min={1} placeholder="e.g. 15" />
          </Field>
        )}
      </div>

      <div className="card bg-ink-50 p-4">
        <p className="mb-3 text-sm font-semibold text-ink-800">Vehicle details {type === "FLEET" ? "(most common vehicle)" : "(optional but improves responses)"}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Make">
            <select name="makeId" className="input" value={makeId} onChange={(e) => { setMakeId(e.target.value); setModelId(""); setEngineId(""); }}>
              <option value="">Select make…</option>
              {makes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Model">
            <select name="modelId" className="input" value={modelId} onChange={(e) => { setModelId(e.target.value); setEngineId(""); }} disabled={!makeId}>
              <option value="">Select model…</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Engine">
            <select name="engineId" className="input" value={engineId} onChange={(e) => setEngineId(e.target.value)} disabled={!modelId}>
              <option value="">Select engine…</option>
              {engines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Year">
            <Input name="year" type="number" min={1950} max={2030} placeholder="e.g. 2016" />
          </Field>
          {type === "FLEET" && (
            <>
              <Field label="Company name">
                <Input name="companyName" placeholder="Your company" />
              </Field>
              <Field label="Part number (if known)">
                <Input name="partNumber" placeholder="e.g. 04465-0K290" />
              </Field>
            </>
          )}
          {type !== "FLEET" && (
            <Field label="Part number (if known)">
              <Input name="partNumber" placeholder="e.g. 04465-0K290" />
            </Field>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Budget min (K)">
          <Input name="budgetMin" type="number" min={0} step="0.01" placeholder="Optional" />
        </Field>
        <Field label="Budget max (K)">
          <Input name="budgetMax" type="number" min={0} step="0.01" placeholder="Optional" />
        </Field>
        <Field label="Your town" required>
          <select name="townId" className="input" required defaultValue="">
            <option value="" disabled>Select town…</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Preferred contact">
        <select name="contactPref" className="input" defaultValue="MESSAGE">
          <option value="MESSAGE">On-platform messages (recommended)</option>
          <option value="PHONE">Phone call</option>
          <option value="WHATSAPP">WhatsApp</option>
        </select>
      </Field>

      <Button type="submit" size="lg" className="w-full" disabled={pending || !isLoggedIn}>
        {pending ? "Submitting…" : "Submit request - free for buyers"}
      </Button>
      <p className="text-center text-xs text-ink-400">
        Free for buyers. Suppliers respond with quotations you can compare by price, condition, location and lead time.
      </p>
    </form>
  );
}
