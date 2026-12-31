"use client";

import { useTransition } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSavePlacementAction } from "../actions";
import { adminSaveAdsenseSettingsAction } from "../actions";
import { Button } from "@/components/ui";

const MODES = ["SEQUENTIAL", "RANDOM", "WEIGHTED", "PRIORITY"] as const;
const INTERVALS = [3, 5, 10, 15, 30] as const;

export function PlacementRow({ placement }: {
  placement: {
    id: string; code: string; name: string; priceWeekly: number; widthHint: string | null; active: boolean;
    rotationMode: string; rotationSeconds: number; adsenseEnabled: boolean; adsenseUnitId: string | null; adsenseDevices: string | null;
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [price, setPrice] = useState(String(placement.priceWeekly));
  const [active, setActive] = useState(placement.active);
  const [rotationMode, setRotationMode] = useState(placement.rotationMode);
  const [rotationSeconds, setRotationSeconds] = useState(String(placement.rotationSeconds));
  const [adsenseEnabled, setAdsenseEnabled] = useState(placement.adsenseEnabled);
  const [adsenseUnitId, setAdsenseUnitId] = useState(placement.adsenseUnitId || "");
  const [adsenseDevices, setAdsenseDevices] = useState(placement.adsenseDevices || "");
  const [msg, setMsg] = useState<string | null>(null);

  function save() {
    start(async () => {
      const res = await adminSavePlacementAction({
        id: placement.id,
        code: placement.code,
        name: placement.name,
        priceWeekly: parseFloat(price) || 0,
        widthHint: placement.widthHint || undefined,
        active,
        rotationMode,
        rotationSeconds: parseInt(rotationSeconds, 10) || 6,
        adsenseEnabled,
        adsenseUnitId,
        adsenseDevices,
      });
      setMsg(res.ok ? "Saved" : res.error || "Save failed");
      router.refresh();
    });
  }

  return (
    <div className="rounded-lg border border-ink-100 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-ink-800">{placement.name}</p>
          <p className="text-xs text-ink-400">{placement.code} · {placement.widthHint || "any size"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-500">K/week</span>
          <input className="input w-24" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Weekly price" />
          <label className="flex items-center gap-1 text-xs text-ink-600">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> active
          </label>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-dashed border-ink-100 pt-2 text-xs text-ink-500">
        <span>Rotation:</span>
        <select className="input w-36 py-1" value={rotationMode} onChange={(e) => setRotationMode(e.target.value)} aria-label="Rotation mode">
          {MODES.map((m) => <option key={m} value={m}>{m.toLowerCase()}</option>)}
        </select>
        <span>every</span>
        <select className="input w-24 py-1" value={rotationSeconds} onChange={(e) => setRotationSeconds(e.target.value)} aria-label="Rotation interval seconds">
          {[...INTERVALS, ...(INTERVALS.includes(parseInt(rotationSeconds, 10) as never) ? [] : [parseInt(rotationSeconds, 10)])].filter((v) => v > 0).map((v) => (
            <option key={v} value={v}>{v}s</option>
          ))}
        </select>
        <span className="ml-3">AdSense (fallback when no paid banner):</span>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={adsenseEnabled} onChange={(e) => setAdsenseEnabled(e.target.checked)} /> enabled
        </label>
        <input className="input w-40 py-1" placeholder="ad-unit slot id" value={adsenseUnitId} onChange={(e) => setAdsenseUnitId(e.target.value)} aria-label="AdSense unit id" />
        <input className="input w-44 py-1" placeholder="devices csv: desktop,tablet,mobile" value={adsenseDevices} onChange={(e) => setAdsenseDevices(e.target.value)} aria-label="AdSense devices" />
        <Button size="sm" disabled={pending} onClick={save}>Save</Button>
        {msg && <span className={msg === "Saved" ? "text-green-700" : "text-red-600"}>{msg}</span>}
      </div>
    </div>
  );
}

export function AdsenseGlobalCard({ enabled, publisherId }: { enabled: boolean; publisherId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [on, setOn] = useState(enabled);
  const [pub, setPub] = useState(publisherId);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="text-xs text-ink-500">
        Global AdSense switch — per-placement units are configured above. AdSense is used only when a placement has no paid banner committed.
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1 text-xs text-ink-600">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /> enabled
        </label>
        <input className="input w-56 py-1" placeholder="ca-pub-XXXXXXXXXXXXXXXX" value={pub} onChange={(e) => setPub(e.target.value)} aria-label="AdSense publisher id" />
        <Button size="sm" disabled={pending} onClick={() => start(async () => {
          const res = await adminSaveAdsenseSettingsAction({ enabled: on, publisherId: pub });
          setMsg(res.ok ? "Saved" : res.error || "Save failed");
          router.refresh();
        })}>Save</Button>
        {msg && <span className={`text-xs ${msg === "Saved" ? "text-green-700" : "text-red-600"}`}>{msg}</span>}
      </div>
    </div>
  );
}
