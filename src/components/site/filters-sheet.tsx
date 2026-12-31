"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

/**
 * App-style filters bottom sheet (mobile / tablet only - the desktop layout
 * keeps the always-visible sidebar). The server-rendered SearchFilters form
 * is passed in as children; submitting it navigates and closes the sheet.
 */
export function FiltersSheet({ children, activeCount = 0 }: { children: React.ReactNode; activeCount?: number }) {
  const [open, setOpen] = useState(false);

  // Lock page scroll while the sheet is open (native modal behaviour)
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-ink-900 px-3 text-xs font-semibold text-white transition active:scale-95"
        aria-haspopup="dialog"
      >
        <SlidersHorizontal size={14} /> Filters
        {activeCount > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Search filters">
          <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="ap-sheet-up absolute inset-x-0 bottom-0 top-10 flex flex-col overflow-hidden rounded-t-2xl bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <h2 className="text-base font-semibold text-ink-900">Filters</h2>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close filters"
                className="rounded-lg bg-ink-100 p-2 text-ink-500 transition active:scale-95"
              >
                <X size={16} />
              </button>
            </div>
            <div
              className="flex-1 overflow-y-auto overscroll-contain"
              style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
            >
              {children}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
