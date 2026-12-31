"use client";

import { useEffect, useState } from "react";
import { X, Download, Share } from "lucide-react";
import { AppIcon } from "./bottom-nav";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "apzm-install-dismissed";

/**
 * App-install banner: Android/Chrome shows a real install button via
 * beforeinstallprompt; iOS Safari shows the Share > Add to Home Screen tip.
 * Rendered only on mobile widths, sits above the bottom tab bar.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const standaloneMq = window.matchMedia("(display-mode: standalone)").matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setStandalone(standaloneMq);

    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && "ontouchend" in document);
    setIsIos(ios);

    const dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (!dismissed && !standaloneMq) setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", handler);

    // iOS never fires beforeinstallprompt - show the manual tip instead.
    if (ios && !dismissed && !standaloneMq) {
      const t = setTimeout(() => setVisible(true), 2500);
      return () => {
        clearTimeout(t);
        window.removeEventListener("beforeinstallprompt", handler);
      };
    }
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!visible || standalone) return null;

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem(DISMISS_KEY, "1");
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") localStorage.setItem(DISMISS_KEY, "1");
    setDeferred(null);
    setVisible(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-[72px] z-40 lg:hidden" style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <div className="flex items-center gap-3 rounded-2xl border border-ink-200 bg-white p-3 shadow-lift ap-swap">
        <AppIcon />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">Get the Autoparts app</p>
          <p className="truncate text-xs text-ink-500">
            {isIos ? "Tap Share, then Add to Home Screen" : "Install for faster browsing & offline access"}
          </p>
        </div>
        {deferred ? (
          <button
            onClick={install}
            className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white active:scale-95"
          >
            <Download size={14} /> Install
          </button>
        ) : (
          <button onClick={dismiss} aria-label="Close" className="rounded-lg p-1.5 text-ink-400 active:scale-95">
            <X size={16} />
          </button>
        )}
        {!deferred && <Share size={16} className="text-ink-300" aria-hidden />}
      </div>
    </div>
  );
}
