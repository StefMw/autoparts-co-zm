"use client";

// Business logo / profile photo uploader.
// Uploads through the validated /api/upload endpoint (magic-byte checked,
// size limited) and stores the returned /uploads/... path in a hidden input
// that is submitted with the surrounding profile form. The preview instantly
// reflects the uploaded image; "Remove" clears the field so the platform
// default (the Autoparts emblem) shows again.
import { useRef, useState } from "react";
import { Alert } from "@/components/ui";

export function LogoUpload({
  name,
  initialUrl,
  label,
  hint,
  fallbackSrc = "/logo-emblem.png?v=5",
  square = false,
}: {
  name: string;
  /** Currently stored logo path ("" = none). */
  initialUrl?: string | null;
  label: string;
  hint?: string;
  /** Placeholder image shown when no logo is set (platform emblem). */
  fallbackSrc?: string;
  square?: boolean;
}) {
  const [url, setUrl] = useState(initialUrl || "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Logo must be under 5 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Use a JPG, PNG or WebP image.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; urls?: string[]; error?: string };
      if (!res.ok || !data.ok || !data.urls?.[0]) {
        setError(data.error || "Upload failed - please try again.");
      } else {
        setUrl(data.urls[0]);
      }
    } catch {
      setError("Upload failed - check your connection and try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="sm:col-span-2">
      <p className="mb-1 text-[13px] font-medium text-ink-800">
        {label}
        {hint && <span className="ml-2 text-xs font-normal text-ink-400">{hint}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden bg-ink-100 ${
            square ? "rounded-2xl" : "rounded-full"
          } ring-1 ring-ink-200`}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Current logo" className="h-full w-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fallbackSrc} alt="" className="h-9 w-auto" />
          )}
        </span>
        <div className="flex flex-col gap-1.5">
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="btn-outline btn-sm"
            >
              {uploading ? "Uploading…" : url ? "Replace logo" : "Upload logo"}
            </button>
            {url && (
              <button type="button" onClick={() => setUrl("")} className="btn-ghost btn-sm text-ink-500">
                Remove
              </button>
            )}
          </span>
          <span className="text-[11px] text-ink-400">JPG, PNG or WebP · under 5 MB · square works best</span>
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        {/* Submitted with the form; empty value clears the logo. */}
        <input type="hidden" name={name} value={url} />
      </div>
      {error && <div className="mt-2"><Alert tone="error">{error}</Alert></div>}
    </div>
  );
}
