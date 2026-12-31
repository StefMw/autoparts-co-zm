"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSearchAction } from "@/app/actions/billing";
import { BookmarkPlus } from "lucide-react";
import { Alert } from "@/components/ui";

export function SaveSearchButton({ query }: { query: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const router = useRouter();

  function save() {
    setError(null);
    start(async () => {
      const res = await saveSearchAction({ name, queryJson: JSON.stringify(query), alerts: true });
      if (res.ok) {
        setOk(true);
        setOpen(false);
        router.refresh();
      } else setError(res.error || "Could not save search");
    });
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="btn-outline btn-sm"
        title="Save this search and get alerts"
      >
        <BookmarkPlus size={14} /> Save this search
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-ink-200 bg-white p-3 shadow-lg">
          {error && <div className="mb-2"><Alert tone="error">{error}</Alert></div>}
          <p className="mb-2 text-xs font-medium text-ink-700">Name this search (e.g. Hilux brake pads Lusaka)</p>
          <input
            className="input mb-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Search name"
            autoFocus
          />
          <div className="flex gap-2">
            <button className="btn-primary btn-sm flex-1" onClick={save} disabled={pending || !name.trim()}>
              {pending ? "Saving…" : "Save with alerts"}
            </button>
            <button className="btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
      {ok && <p className="mt-1 text-right text-xs text-green-700">Saved - see Dashboard → Saved searches</p>}
    </div>
  );
}
