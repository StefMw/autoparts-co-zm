"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminSavePlanAction, adminSavePromotionAction, adminSaveLeadPackageAction, adminSaveSettingAction } from "../actions";
import { Button, Input, Alert } from "@/components/ui";
import { useState } from "react";

function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    setOk(false);
    start(async () => {
      const res = await fn();
      if (res.ok) { setOk(true); router.refresh(); }
      else setError(res.error || "Save failed");
    });
  }
  return { pending, error, ok, run };
}

export function PlanEditor({ plans }: { plans: { id: string; code: string; audience: string; name: string; priceMonthly: number; priceYearly: number | null; activeListingLimit: number; leadCreditsPerMonth: number; active: boolean }[] }) {
  const { pending, error, ok, run } = useSave();
  const [rows, setRows] = useState(plans);

  function update(id: string, patch: Partial<(typeof plans)[number]>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  return (
    <div>
      {error && <Alert tone="error">{error}</Alert>}
      {ok && <Alert tone="success">Plans saved.</Alert>}
      <div className="mt-3 space-y-2">
        {rows.map((p) => (
          <div key={p.id} className="grid items-center gap-2 rounded-lg border border-ink-100 p-3 sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_0.8fr_auto]">
            <div>
              <p className="text-sm font-semibold text-ink-900">{p.name}</p>
              <p className="text-xs text-ink-400">{p.code} · {p.audience.toLowerCase()}</p>
            </div>
            <label className="text-xs text-ink-500">Monthly K
              <input className="input mt-0.5" type="number" min={0} value={p.priceMonthly} onChange={(e) => update(p.id, { priceMonthly: parseFloat(e.target.value) || 0 })} />
            </label>
            <label className="text-xs text-ink-500">Yearly K
              <input className="input mt-0.5" type="number" min={0} value={p.priceYearly ?? 0} onChange={(e) => update(p.id, { priceYearly: parseFloat(e.target.value) || null })} />
            </label>
            <label className="text-xs text-ink-500">Listings
              <input className="input mt-0.5" type="number" min={0} value={p.activeListingLimit} onChange={(e) => update(p.id, { activeListingLimit: parseInt(e.target.value) || 0 })} />
            </label>
            <label className="text-xs text-ink-500">Credits/mo
              <input className="input mt-0.5" type="number" min={0} value={p.leadCreditsPerMonth} onChange={(e) => update(p.id, { leadCreditsPerMonth: parseInt(e.target.value) || 0 })} />
            </label>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-xs text-ink-600">
                <input type="checkbox" checked={p.active} onChange={(e) => update(p.id, { active: e.target.checked })} /> active
              </label>
              <Button size="sm" disabled={pending} onClick={() => run(() => adminSavePlanAction({ id: p.id, code: p.code, audience: p.audience, name: p.name, priceMonthly: p.priceMonthly, priceYearly: p.priceYearly, activeListingLimit: p.activeListingLimit, leadCreditsPerMonth: p.leadCreditsPerMonth, active: p.active }))}>
                Save
              </Button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-400">Price changes take effect immediately at checkout; existing subscriptions keep their renewal schedule.</p>
      {pending && <p className="mt-1 text-xs text-ink-400">Saving…</p>}
    </div>
  );
}

export function PromotionEditor({ promos }: { promos: { id: string; code: string; name: string; price: number; durationDays: number; active: boolean }[] }) {
  const { pending, error, ok, run } = useSave();
  const [rows, setRows] = useState(promos);
  function update(id: string, patch: Partial<(typeof promos)[number]>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  return (
    <div>
      {error && <Alert tone="error">{error}</Alert>}
      {ok && <Alert tone="success">Promotions saved.</Alert>}
      <div className="mt-3 space-y-2">
        {rows.map((p) => (
          <div key={p.id} className="grid items-center gap-2 rounded-lg border border-ink-100 p-3 sm:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
            <div>
              <p className="text-sm font-semibold text-ink-900">{p.name}</p>
              <p className="text-xs text-ink-400">{p.code}</p>
            </div>
            <label className="text-xs text-ink-500">Price K
              <input className="input mt-0.5" type="number" min={0} value={p.price} onChange={(e) => update(p.id, { price: parseFloat(e.target.value) || 0 })} />
            </label>
            <label className="text-xs text-ink-500">Days
              <input className="input mt-0.5" type="number" min={1} value={p.durationDays} onChange={(e) => update(p.id, { durationDays: parseInt(e.target.value) || 1 })} />
            </label>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-xs text-ink-600">
                <input type="checkbox" checked={p.active} onChange={(e) => update(p.id, { active: e.target.checked })} /> active
              </label>
              <Button size="sm" disabled={pending} onClick={() => run(() => adminSavePromotionAction({ id: p.id, code: p.code, name: p.name, price: p.price, durationDays: p.durationDays, active: p.active }))}>Save</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LeadPackageEditor({ packs }: { packs: { id: string; name: string; credits: number; price: number; active: boolean }[] }) {
  const { pending, error, ok, run } = useSave();
  const [rows, setRows] = useState(packs);
  function update(id: string, patch: Partial<(typeof packs)[number]>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }
  return (
    <div>
      {error && <Alert tone="error">{error}</Alert>}
      {ok && <Alert tone="success">Lead packages saved.</Alert>}
      <div className="mt-3 space-y-2">
        {rows.map((p) => (
          <div key={p.id} className="grid items-center gap-2 rounded-lg border border-ink-100 p-3 sm:grid-cols-[1.2fr_0.8fr_0.8fr_auto]">
            <p className="text-sm font-semibold text-ink-900">{p.name}</p>
            <label className="text-xs text-ink-500">Credits
              <input className="input mt-0.5" type="number" min={1} value={p.credits} onChange={(e) => update(p.id, { credits: parseInt(e.target.value) || 1 })} />
            </label>
            <label className="text-xs text-ink-500">Price K
              <input className="input mt-0.5" type="number" min={0} value={p.price} onChange={(e) => update(p.id, { price: parseFloat(e.target.value) || 0 })} />
            </label>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-xs text-ink-600">
                <input type="checkbox" checked={p.active} onChange={(e) => update(p.id, { active: e.target.checked })} /> active
              </label>
              <Button size="sm" disabled={pending} onClick={() => run(() => adminSaveLeadPackageAction({ id: p.id, name: p.name, credits: p.credits, price: p.price, active: p.active }))}>Save</Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingRow({ settingKey, value, type, label }: { settingKey: string; value: string; type: string; label: string }) {
  const { pending, error, ok, run } = useSave();
  const [val, setVal] = useState(value);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 p-3">
      <div>
        <p className="text-sm font-medium text-ink-800">{label}</p>
        <p className="text-xs text-ink-400">{settingKey} ({type})</p>
      </div>
      <div className="flex items-center gap-2">
        {type === "boolean" ? (
          <select className="input w-24" value={val} onChange={(e) => setVal(e.target.value)}>
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        ) : (
          <input className="input w-44" value={val} onChange={(e) => setVal(e.target.value)} />
        )}
        <Button size="sm" disabled={pending} onClick={() => run(() => adminSaveSettingAction(settingKey, val, type))}>Save</Button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {ok && <span className="text-xs text-green-700">saved</span>}
    </div>
  );
}
