"use client";

// Client-side banner rotator (spec Part 15.2): multiple paid banners rotate
// inside one placement without a page reload, at an admin-configured interval,
// in one of four modes. Rotation pauses while the visitor interacts with the
// banner; transitions are simple fades and fully disabled for users who
// prefer reduced motion (accessibility).

import { useEffect, useMemo, useRef, useState } from "react";
import type { ActiveAd, RotationMode } from "@/lib/ads";

interface Props {
  ads: ActiveAd[];
  mode: RotationMode;
  seconds: number;
  heightClass: string;
  className?: string;
}

function pickStart(mode: RotationMode, ads: ActiveAd[]): number {
  if (ads.length <= 1) return 0;
  if (mode === "RANDOM") return Math.floor(Math.random() * ads.length);
  if (mode === "WEIGHTED") {
    const total = ads.reduce((s, a) => s + a.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < ads.length; i++) {
      r -= ads[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  }
  return 0; // SEQUENTIAL + PRIORITY start at the first (priority-sorted) banner
}

function pickNext(mode: RotationMode, ads: ActiveAd[], current: number): number {
  if (ads.length <= 1) return 0;
  if (mode === "RANDOM") {
    if (ads.length === 2) return 1 - current;
    let n = Math.floor(Math.random() * ads.length);
    if (n === current) n = (n + 1) % ads.length;
    return n;
  }
  if (mode === "WEIGHTED") {
    const weighted: number[] = [];
    ads.forEach((a, i) => {
      for (let w = 0; w < a.weight; w++) weighted.push(i);
    });
    let n = weighted[Math.floor(Math.random() * weighted.length)];
    if (n === current) n = weighted[(weighted.indexOf(current) + 1) % weighted.length];
    return n;
  }
  return (current + 1) % ads.length; // SEQUENTIAL / PRIORITY cycle in order
}

export function BannerRotator({ ads, mode, seconds, heightClass, className }: Props) {
  const [index, setIndex] = useState(() => pickStart(mode, ads));
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touched = useRef(false);

  const order = useMemo(() => ads, [ads]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (order.length <= 1 || paused || reducedMotion) return;
    const interval = Math.min(60, Math.max(3, seconds)) * 1000;
    const t = setInterval(() => {
      setIndex((cur) => pickNext(mode, order, cur));
    }, interval);
    return () => clearInterval(t);
  }, [mode, order, paused, reducedMotion, seconds]);

  // Impression beacon on every client-side rotation (the first impression is
  // counted server-side during SSR — skip index 0 on first mount).
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    fetch("/api/ads/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId: order[index]?.id }),
    }).catch(() => {});
  }, [index, order]);

  const ad = order[index];
  if (!ad) return null;

  return (
    <div
      className={`relative block overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card ${className || ""}`}
      data-campaign={ad.id}
      data-rotator
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => {
        touched.current = true;
        setPaused(true);
      }}
      aria-roledescription="carousel"
      aria-label={`Sponsored advertisement${order.length > 1 ? ` ${index + 1} of ${order.length}` : ""}`}
    >
      <div className={reducedMotion ? "" : "transition-opacity duration-500"}>
        {ad.htmlSnippet ? (
          <div dangerouslySetInnerHTML={{ __html: ad.htmlSnippet }} />
        ) : (
          <a
            href={`/api/ads/click/${ad.id}`}
            target="_blank"
            rel="nofollow sponsored noopener"
            className="block"
          >
            {ad.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ad.imageUrl} alt={ad.name} className={`w-full object-cover ${heightClass}`} loading="lazy" />
            ) : (
              <div className={`flex ${heightClass} flex-col items-center justify-center bg-ink-900 text-white`}>
                <span className="text-lg font-bold">{ad.name}</span>
                {ad.linkUrl && <span className="text-xs text-brand-400">{ad.linkUrl}</span>}
              </div>
            )}
          </a>
        )}
      </div>
      <span className="absolute right-1 top-1 rounded bg-ink-900/80 px-1.5 py-0.5 text-[10px] font-medium text-white">Sponsored</span>
      {order.length > 1 && (
        <span className="absolute bottom-1 left-1 flex gap-1">
          {order.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show advertisement ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-white" : "bg-white/40"}`}
            />
          ))}
        </span>
      )}
    </div>
  );
}
