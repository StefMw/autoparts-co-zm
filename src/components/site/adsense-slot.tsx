"use client";

// Google AdSense slot — a SEPARATE advertising source from directly sold
// banners (spec Part 15.8). The loader script is injected at most once per
// page (guarded against duplicate injection); each placement renders its own
// <ins class="adsbygoogle"> unit. Ads are never artificially refreshed, and
// availability/fill is entirely controlled by Google.

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const DEVICE_CLASS: Record<string, string> = {
  desktop: "",
  tablet: "",
  mobile: "",
};

let loaderInjected = false;

function injectLoader(publisherId: string) {
  if (loaderInjected || typeof window === "undefined") return;
  if (document.querySelector('script[data-adsense-loader="1"]')) {
    loaderInjected = true;
    return;
  }
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
  s.crossOrigin = "anonymous";
  s.setAttribute("data-adsense-loader", "1");
  document.head.appendChild(s);
  loaderInjected = true;
}

export function AdsenseSlot({
  placement,
  unitId,
  publisherId,
  device,
  className,
  heightClass,
}: {
  placement: string;
  unitId: string | null;
  publisherId: string;
  device: string;
  className?: string;
  heightClass?: string;
}) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!unitId || !publisherId) return;
    injectLoader(publisherId);
    try {
      if (!pushed.current) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        pushed.current = true;
      }
    } catch {
      /* Google controls availability; a failed push must not break the page */
    }
  }, [unitId, publisherId]);

  if (!unitId || !publisherId) return null;
  void DEVICE_CLASS;
  void device;
  void placement;

  return (
    <div className={className || ""}>
      <ins
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={publisherId}
        data-ad-slot={unitId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
      <span className="sr-only">Advertisement</span>
    </div>
  );
}
