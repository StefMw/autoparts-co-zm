"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

interface Suggestion {
  type: string;
  label: string;
  href: string;
}

export function SearchBar({ compact = false, compactMini = false, onDark = false }: { compact?: boolean; compactMini?: boolean; onDark?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.items || []);
          setOpen(true);
        }
      } catch {
        /* ignore */
      }
    }, 220);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`/spare-parts?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <form onSubmit={submit} className="relative">
        <Search size={16} className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${onDark ? "text-white/50" : "text-ink-400"}`} aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Search parts, part numbers, vehicles, sellers…"
          aria-label="Search spare parts"
          className={compactMini
            ? onDark
              ? "w-full rounded-lg border border-white/15 bg-white/10 py-1.5 pl-8 pr-2 text-sm text-white placeholder:text-white/45 outline-none transition focus:border-brand-500"
              : "w-full rounded-lg border border-ink-300 bg-white py-1.5 pl-8 pr-2 text-sm outline-none focus:border-brand-500"
            : onDark
              ? "w-full rounded-xl border border-white/15 bg-white/10 py-2.5 pl-9 pr-24 text-sm text-white placeholder:text-white/45 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              : "w-full rounded-xl border border-ink-300 bg-white py-2.5 pl-9 pr-24 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"}
        />
        {!compactMini && (
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-brand-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Search
          </button>
        )}
      </form>
      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-lift">
          {suggestions.map((s, i) => (
            <a
              key={i}
              href={s.href}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm hover:bg-ink-50"
            >
              <span className="truncate text-ink-800">{s.label}</span>
              <span className="chip bg-ink-100 text-ink-500">{s.type}</span>
            </a>
          ))}
          <button
            onClick={(e) => { e.preventDefault(); submit(e as unknown as React.FormEvent); }}
            className="w-full border-t border-ink-100 bg-ink-50 px-3.5 py-2 text-left text-xs font-medium text-brand-700 hover:bg-ink-100"
          >
            See all results for &quot;{q}&quot;
          </button>
        </div>
      )}
    </div>
  );
}
