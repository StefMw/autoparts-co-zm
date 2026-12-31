"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Package, MessageSquare, SearchCheck, CalendarDays, CreditCard,
  Coins, Megaphone, Truck, Wrench, Store, ShieldCheck, Star, Bookmark, Settings,
  Bell, Car, Building2, ClipboardList, BarChart3, MoreHorizontal, X, LogOut,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";

export type ShellNavItem = { href: string; label: string; icon: string; badge?: number };

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, Package, MessageSquare, SearchCheck, CalendarDays, CreditCard,
  Coins, Megaphone, Truck, Wrench, Store, ShieldCheck, Star, Bookmark, Settings,
  Bell, Car, Building2, ClipboardList, BarChart3,
};

/** First day-of-month style initials avatar (e.g. "Mwale Chanda" -> "MC"). */
function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "U";
}

/**
 * Native-app chrome for the dashboard on phones:
 *  - dark sticky app bar (logo lockup, notifications, avatar)
 *  - role-aware bottom tab bar (Dashboard · primary · Messages ·
 *    Notifications · More) exactly as in the approved concept
 *  - "More" bottom sheet with every section, admin link and logout
 * All chrome is mobile-only (lg:hidden); desktop keeps the sidebar.
 * While mounted it also hides the marketing header/footer below lg so the
 * dashboard fills the screen like an installed app.
 */
export function DashboardAppShell({
  user,
  items,
  isAdmin,
  children,
}: {
  user: { name: string; roleLabel: string; avatarUrl?: string | null };
  items: ShellNavItem[];
  isAdmin: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);

  // App chrome: hide marketing header/footer + reserve room for the tab bar.
  useEffect(() => {
    document.body.classList.add("dash-chrome", "has-dashbar");
    return () => document.body.classList.remove("dash-chrome", "has-dashbar");
  }, []);

  // Lock scroll while the sheet is open.
  useEffect(() => {
    document.body.classList.toggle("sheet-open", sheetOpen);
    return () => document.body.classList.remove("sheet-open");
  }, [sheetOpen]);

  // Close the sheet whenever the section changes.
  useEffect(() => setSheetOpen(false), [pathname]);

  const byHref = useMemo(() => new Map(items.map((i) => [i.href, i])), [items]);
  const find = (href: string) => byHref.get(href);

  // Primary section tab: the first content item for this role (excluding
  // Dashboard itself, messaging and utility pages), falling back to the
  // admin panel for administrators.
  const primaryItem = items.find(
    (i) =>
      i.href !== "/dashboard" &&
      i.href !== "/notifications" &&
      !i.href.startsWith("/dashboard/messages") &&
      !i.href.startsWith("/dashboard/listings/new") &&
      !i.href.startsWith("/dashboard/services") &&
      !i.href.startsWith("/dashboard/settings"),
  );
  const primaryHref = primaryItem?.href ?? (isAdmin ? "/admin" : "/dashboard");
  const primaryLabel = primaryItem?.label ?? (isAdmin ? "Overview" : "Dashboard");

  const notifItem = find("/notifications");

  const current = [...byHref.values()]
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];

  // Bottom tabs exactly as in the approved concept:
  // Dashboard · <primary section> · Messages · Notifications · More
  const tabs: { href: string; label: string; icon: LucideIcon; badge?: number; active: boolean }[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, active: pathname === "/dashboard" },
    {
      href: primaryHref,
      label: primaryLabel,
      icon: ICONS[primaryItem?.icon || "Package"] || Package,
      badge: primaryItem?.badge,
      active: pathname === primaryHref || pathname.startsWith(primaryHref + "/"),
    },
    {
      href: "/dashboard/messages", label: "Messages", icon: MessageSquare,
      badge: find("/dashboard/messages")?.badge,
      active: pathname.startsWith("/dashboard/messages"),
    },
    {
      href: "/notifications", label: "Notifications", icon: Bell,
      badge: notifItem?.badge,
      active: pathname.startsWith("/notifications"),
    },
    { href: "#more", label: "More", icon: MoreHorizontal, active: false },
  ];

  return (
    <>
      {/* ---------- mobile app bar ---------- */}
      <header
        className="dash-appbar sticky top-0 z-30 -mx-3 mb-3 border-b border-ink-800 bg-ink-900 text-white sm:-mx-4 lg:hidden"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="flex items-center gap-2.5 px-3 py-2">
          <Link href="/" aria-label="Autoparts.co.zm home" className="flex items-center active:opacity-80">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-white.png?v=5" alt="Autoparts.co.zm - Zambia's Automotive Marketplace" className="h-8 w-auto" />
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            <Link
              href="/notifications"
              aria-label={`Notifications${notifItem?.badge ? " - unread" : ""}`}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-100 transition active:scale-90 hover:bg-white/10"
            >
              <Bell size={19} />
              {Boolean(notifItem?.badge) && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-ink-900">
                  {notifItem?.badge}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Open dashboard menu"
              aria-expanded={sheetOpen}
              className="flex h-9 items-center gap-0.5 rounded-full pl-0.5 pr-1 transition active:scale-90"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover ring-2 ring-white/25" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-bold tracking-wide text-white ring-2 ring-white/15">
                  {initials(user.name)}
                </span>
              )}
              <ChevronDown size={14} className="text-ink-200" />
            </button>
          </div>
        </div>
      </header>

      {/* ---------- page content (all breakpoints) ---------- */}
      <div key={pathname} className="ap-swap min-w-0">{children}</div>

      {/* ---------- mobile bottom tab bar ---------- */}
      <nav
        aria-label="Dashboard navigation"
        className="dash-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 shadow-[0_-6px_24px_-12px_rgba(15,23,42,0.25)] backdrop-blur supports-[backdrop-filter]:bg-white/90 lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((t) => {
            if (t.href === "#more") {
              return (
                <button
                  key="more"
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 pb-1 pt-1.5 transition active:scale-95"
                  aria-label="More dashboard sections"
                >
                  <span className="flex h-7 w-9 items-center justify-center rounded-full">
                    <MoreHorizontal size={20} className="text-ink-400" />
                  </span>
                  <span className="text-[10px] leading-none text-ink-500">More</span>
                </button>
              );
            }
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 pb-1 pt-1.5 transition active:scale-95"
              >
                <span className="relative flex h-7 w-9 items-center justify-center rounded-full">
                  <t.icon size={20} strokeWidth={t.active ? 2.4 : 1.8} className={t.active ? "text-[#0f68fb]" : "text-ink-400"} />
                  {Boolean(t.badge) && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {t.badge}
                    </span>
                  )}
                </span>
                <span className={`text-[10px] leading-none ${t.active ? "font-bold text-[#0f68fb]" : "text-ink-500"}`}>{t.label}</span>
                {t.active && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[#0f68fb]" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ---------- "More" bottom sheet ---------- */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="All dashboard sections">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 w-full bg-ink-900/55 backdrop-blur-sm"
          />
          <div className="ap-sheet-up absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white shadow-lift" style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}>
            <div className="sticky top-0 flex items-center justify-between border-b border-ink-100 bg-white/95 px-4 py-3 backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-900 text-sm font-bold text-white">{initials(user.name)}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
                  <p className="truncate text-xs capitalize text-ink-400">{user.roleLabel} account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-100 text-ink-600 transition active:scale-90"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 px-3 py-3 sm:grid-cols-4">
              {items.map((i) => {
                const Icon = ICONS[i.icon] || Package;
                const active = pathname === i.href || pathname.startsWith(i.href + "/");
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 text-center transition active:scale-95 ${
                      active ? "border-brand-200 bg-brand-50 text-brand-700" : "border-ink-100 bg-white text-ink-600"
                    }`}
                  >
                    <Icon size={21} strokeWidth={active ? 2.3 : 1.8} className={active ? "text-brand-600" : "text-ink-400"} />
                    <span className={`text-[11px] leading-tight ${active ? "font-semibold text-brand-700" : "font-medium text-ink-600"}`}>{i.label}</span>
                    {Boolean(i.badge) && (
                      <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                        {i.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            <div className="space-y-2 border-t border-ink-100 px-3 pt-3">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 text-sm font-semibold text-brand-700 transition active:scale-[0.98]"
                >
                  <ShieldCheck size={16} /> Admin panel
                </Link>
              )}
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white text-sm font-semibold text-ink-600 transition active:scale-[0.98]"
                >
                  <LogOut size={16} /> Log out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
