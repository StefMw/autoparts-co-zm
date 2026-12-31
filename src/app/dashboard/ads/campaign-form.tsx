"use client";

import { useActionState, useRef, useState } from "react";
import { createCampaignAction } from "@/app/actions/business";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";

export function CampaignForm({ placements }: { placements: { id: string; name: string; priceWeekly: number; widthHint: string | null }[] }) {
  const [state, formAction, pending] = useActionState(createCampaignAction, null);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.[0]) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", files[0]);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; urls?: string[]; error?: string };
      if (data.ok && data.urls?.[0]) setImageUrl(data.urls[0]);
      else setUploadError(data.error || "Upload failed");
    } catch {
      setUploadError("Upload failed — paste a hosted image URL instead");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
      <Field label="Placement" required>
        <select name="placementId" className="input" required defaultValue="">
          <option value="" disabled>Select placement…</option>
          {placements.map((p) => (
            <option key={p.id} value={p.id}>{p.name} - K{p.priceWeekly}/week {p.widthHint ? `(${p.widthHint})` : ""}</option>
          ))}
        </select>
      </Field>
      <Field label="Campaign name" required><Input name="name" required placeholder="e.g. Tyre brand - homepage June" /></Field>
      <Field label="Banner image" hint="Upload a file below or paste a hosted image URL">
        <Input name="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://… or /uploads/…" />
      </Field>
      <Field label="Upload banner" hint={uploading ? "Uploading…" : "The image URL fills automatically on success"}>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={(e) => upload(e.target.files)} />
      </Field>
      {uploadError && <div className="sm:col-span-2"><Alert tone="error">{uploadError}</Alert></div>}
      <Field label="Link URL" hint="Where clicks go">
        <Input name="linkUrl" placeholder="https://your-site.zm" />
      </Field>
      <Field label="Weeks" required hint="Budget = weeks x placement price">
        <Input name="weeks" type="number" min={1} max={26} defaultValue={1} required />
      </Field>
      <Field label="Device targeting" hint="Optional - limit where the banner appears">
        <select name="devices" className="input" defaultValue="">
          <option value="">All devices</option>
          <option value="desktop">Desktop only</option>
          <option value="mobile">Mobile only</option>
          <option value="desktop,mobile">Desktop and mobile</option>
          <option value="desktop,tablet">Desktop and tablet</option>
        </select>
      </Field>
      <Field label="HTML snippet (optional)" className="sm:col-span-2" hint="Advanced: custom creative instead of an image (scripts are stripped automatically)">
        <Textarea name="htmlSnippet" rows={2} placeholder="<a href='…'>…</a>" />
      </Field>
      <Field label="Payment method" required>
        <select name="method" className="input" defaultValue="MANUAL">
          <option value="MTN_MOMO">MTN Mobile Money</option>
          <option value="AIRTEL_MONEY">Airtel Money</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
          <option value="MANUAL">Pay via platform (reference issued)</option>
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create campaign & request payment"}</Button>
        <p className="mt-2 text-xs text-ink-400">
          Campaigns go live after (1) payment verification and (2) content review by our advertising team. Sponsored content is always labelled.
        </p>
      </div>
    </form>
  );
}
