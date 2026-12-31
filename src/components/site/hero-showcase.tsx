"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import { priceLabel } from "@/lib/money";

export type HeroShowcaseItem = {
  slug: string;
  title: string;
  price: number | null;
  priceType: string;
  imageUrl: string;
  townName: string | null;
  sellerName: string | null;
  verified: boolean;
  badge: "Featured" | "Just listed";
};

const ROTATE_MS = 4200;

/**
 * Floating "Verified" card in the hero: cycles through featured + latest
 * listings one by one (carousel), pausing while the user hovers it.
 * Renders nothing when there are no listings in the DB (fresh install).
 */
export function HeroShowcase({ items }: { items: HeroShowcaseItem[] }) {
  const list = items.slice(0, 10);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    if (list.length <= 1) return;
    const t = setInterval(() => {
      if (!paused.current && !document.hidden) {
        setIndex((i) => (i + 1) % list.length);
      }
    }, ROTATE_MS);
    return () => clearInterval(t);
  }, [list.length]);

  if (list.length === 0) return null;

  const current = list[Math.min(index, list.length - 1)];
  const location = `${current.townName || "Zambia"} · ${current.sellerName || "Verified seller"}`;

  return (
    <div
      className="ap-fade-up ap-d2 absolute right-0 top-0 w-64 rotate-2"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      <div className="ap-float overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lift">
        {/* Stacked images cross-fading */}
        <div className="relative aspect-[16/10] overflow-hidden bg-ink-100">
          {list.map((item, i) => (
            <Link
              key={item.slug + i}
              href={`/listing/${item.slug}`}
              tabIndex={i === index ? 0 : -1}
              aria-hidden={i !== index}
              className={`absolute inset-0 transition-all duration-700 ease-out ${
                i === index ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl || "/icons/icon-512.png?v=5"}
                alt={item.title}
                className="h-full w-full object-cover"
                loading={i === 0 ? "eager" : "lazy"}
              />
            </Link>
          ))}

          {/* Featured / Just listed chip */}
          <span
            className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${
              current.badge === "Featured" ? "bg-brand-600 text-white" : "bg-white/95 text-ink-800"
            }`}
          >
            {current.badge}
          </span>
        </div>

        {/* Text panel — swaps with a quick fade on each rotation */}
        <div className="p-3.5">
          <div key={index} className="ap-swap">
            <Link href={`/listing/${current.slug}`} className="line-clamp-1 text-sm font-semibold text-ink-900 hover:text-brand-700">
              {current.title}
            </Link>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-lg font-bold text-ink-900">
                {current.price != null ? priceLabel(current.price, current.priceType) : "Best price"}
              </span>
              {current.verified && (
                <span className="chip bg-green-50 text-green-700">
                  <ShieldCheck size={12} /> Verified
                </span>
              )}
            </div>
            <p className="mt-1.5 flex items-center gap-1 truncate text-xs text-ink-500">
              <MapPin size={12} />
              {location}
            </p>
          </div>

          {/* Carousel controls: dots + counter */}
          {list.length > 1 && (
            <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-2.5">
              <div className="flex items-center gap-1.5">
                {list.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Show listing ${i + 1} of ${list.length}`}
                    onClick={() => setIndex(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === index ? "w-4 bg-brand-600" : "w-1.5 bg-ink-200 hover:bg-ink-300"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-medium tabular-nums text-ink-400">
                {index + 1} / {list.length}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
