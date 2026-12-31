"use client";

import { useRef, useState } from "react";
import { UploadCloud, X } from "lucide-react";
import { Alert } from "@/components/ui";

export function ImageUploader({
  name = "images",
  max = 8,
  initial = [],
}: {
  name?: string;
  max?: number;
  initial?: string[];
}) {
  const [urls, setUrls] = useState<string[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of Array.from(files).slice(0, max - urls.length)) fd.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; urls?: string[]; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Upload failed");
      setUrls((prev) => [...prev, ...(data.urls || [])].slice(0, max));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input type="hidden" name={name} value={urls[0] || ""} />
      {urls.map((u, i) => <input key={`${u}-${i}`} type="hidden" name={name} value={u} />)}
      <div className="flex flex-wrap gap-2">
        {urls.map((u) => (
          <div key={u} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-ink-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => setUrls((prev) => prev.filter((p) => p !== u))}
              className="absolute right-1 top-1 rounded bg-ink-900/80 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {urls.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-ink-300 text-ink-400 hover:border-brand-500 hover:text-brand-600"
          >
            <UploadCloud size={18} />
            <span className="text-[10px]">{uploading ? "Uploading…" : "Add photo"}</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      <p className="mt-1 text-xs text-ink-400">JPG, PNG or WebP, up to 5 MB each, {max} max. First photo is the cover.</p>
      {error && <div className="mt-2"><Alert tone="error">{error}</Alert></div>}
    </div>
  );
}
