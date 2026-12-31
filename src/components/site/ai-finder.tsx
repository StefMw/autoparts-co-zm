"use client";

import { useTransition, useState } from "react";
import { aiFindPartsAction } from "@/app/actions/ai";
import { Button } from "@/components/ui";
import { Sparkles } from "lucide-react";

// Spec Part 17.1: describe the required component in natural language.
// The parser extracts part/category/vehicle intent and runs the normal
// marketplace search with those filters — clearly labelled as an assistant.
export function AiFinderForm({ compact = false }: { compact?: boolean }) {
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);

  function submit() {
    if (!q.trim()) return;
    start(async () => {
      const res = await aiFindPartsAction(q.trim());
      if (res.ok && res.url) {
        if (res.note) setNote(res.note);
        window.location.href = res.url;
      } else {
        setNote(res.error || "Could not parse that description — try naming the part and your vehicle.");
      }
    });
  }

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Sparkles size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-500" />
          <input
            className="input pl-9"
            placeholder={compact ? "Describe a part, e.g. front left headlight for 2015 Toyota Hilux" : "Describe the part you need in plain words — e.g. \"front left headlight for a 2015 Toyota Hilux\""}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } }}
            aria-label="Describe the part you need"
          />
        </div>
        <Button disabled={pending || !q.trim()} onClick={submit}>{pending ? "Searching…" : "Find parts"}</Button>
      </div>
      {note && <p className="mt-1.5 text-xs text-ink-400">{note}</p>}
    </div>
  );
}
