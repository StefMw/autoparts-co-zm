"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Home, CarFront, Plus, Warehouse, User } from "lucide-react";

/**
 * Native-app style bottom tab bar (mobile only).
 * Hidden on desktop (lg), inside dashboard/admin (they have their own chrome)
 * and on listing detail pages (which get their own sticky action bar).
 */
export function BottomNav({ loggedIn }: { loggedIn: boolean }) {
  const pathname = usePathname();

  const hidden =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/listing/") ||
    pathname.startsWith("/checkout/");

  // Toggle body padding so content is never covered by the tab bar
  // (and dashboard/admin/listing pages keep their own layout).
  // The padding rule itself only applies below the lg breakpoint (globals.css).
  useEffect(() => {
    document.body.classList.toggle("has-tabbar", !hidden);
    return () => document.body.classList.remove("has-tabbar");
  }, [hidden]);

  if (hidden) return null;

  const tabs = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/spare-parts", label: "Parts", icon: CarFront, active: pathname.startsWith("/spare-parts") },
    { href: "/request-a-part", label: "Request", icon: Plus, active: pathname.startsWith("/request-a-part"), center: true },
    { href: "/breaking-yards", label: "Yards", icon: Warehouse, active: pathname.startsWith("/breaking-yards") },
    { href: loggedIn ? "/dashboard" : "/login", label: loggedIn ? "Account" : "Login", icon: User, active: loggedIn ? pathname.startsWith("/dashboard") : pathname.startsWith("/login") },
  ];

  return (
    <nav
      aria-label="Bottom navigation"
      className="bottom-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90 shadow-[0_-6px_24px_-12px_rgba(15,23,42,0.25)] lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map((t) => {
          const isActive = t.active;
          if (t.center) {
            return (
              <Link key={t.href} href={t.href} className="relative flex flex-col items-center justify-end pb-1 pt-1" aria-label="Request a part" aria-current={isActive ? "page" : undefined}>
                <span
                  className={`-mt-5 flex h-[52px] w-[52px] items-center justify-center rounded-full shadow-lift transition active:scale-90 ${
                    isActive ? "bg-brand-700 ring-4 ring-brand-200" : "bg-brand-600"
                  }`}
                >
                  <t.icon size={24} className="text-white" strokeWidth={2.4} />
                </span>
                <span className={`mt-1 text-[10px] font-semibold ${isActive ? "text-brand-700" : "text-ink-500"}`}>
                  {t.label}
                </span>
              </Link>
            );
          }
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={isActive ? "page" : undefined}
              className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 pt-1.5 pb-1 transition active:scale-95"
            >
              <span
                className={`flex h-7 w-9 items-center justify-center rounded-full transition-colors ${
                  isActive ? "bg-brand-50" : ""
                }`}
              >
                <t.icon size={20} strokeWidth={isActive ? 2.4 : 1.8} className={isActive ? "text-brand-600" : "text-ink-400"} />
              </span>
              <span className={`text-[10px] leading-none ${isActive ? "font-semibold text-brand-700" : "text-ink-500"}`}>
                {t.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Small round app icon used by the install prompt. */
export function AppIcon() {
  return <img src="/icons/icon-192.png?v=5" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />;
}
