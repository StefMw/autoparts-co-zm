"use client";

import { useRouter } from "next/navigation";

type Value = string | string[] | undefined;

const OPTIONS = [
  { v: "", l: "Sort: Newest first" },
  { v: "price_asc", l: "Sort: Price low to high" },
  { v: "price_desc", l: "Sort: Price high to low" },
  { v: "popular", l: "Sort: Most viewed" },
];

/**
 * App-style sort control: navigating on change (no extra "Sort" button).
 * Used on the spare-parts listing toolbar (mobile + desktop).
 */
export function SortSelect({ values, basePath = "/spare-parts" }: { values: Record<string, Value>; basePath?: string }) {
  const router = useRouter();
  const sort = typeof values.sort === "string" ? values.sort : "";

  const onChange = (next: string) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(values)) {
      if (k === "sort" || !v) continue;
      if (Array.isArray(v)) for (const item of v) params.append(k, item);
      else params.set(k, v);
    }
    if (next) params.set("sort", next);
    router.push(`${basePath}${params.size ? `?${params.toString()}` : ""}`, { scroll: true });
  };

  return (
    <select
      value={sort}
      onChange={(e) => onChange(e.target.value)}
      className="input h-9 w-auto py-0 text-xs sm:text-sm"
      aria-label="Sort results"
    >
      {OPTIONS.map((o) => (
        <option key={o.v} value={o.v}>{o.l}</option>
      ))}
    </select>
  );
}
