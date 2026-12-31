// Mobile dashboard building blocks — pixel-faithful to the approved
// seller-dashboard concept (navy app chrome, orange CTA, white stat
// cards with green deltas, dark-headed list sections).
// Server-safe: pure presentational, navigation via <Link>.
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, Crown, BadgeCheck, MapPin } from "lucide-react";

export const NAVY_DEEP = "#061f39"; // app bar
export const NAVY = "#0c2544"; // cards, section headers, banner
export const CTA_ORANGE = "#fe6a05";
export const LINK_BLUE = "#0f68fb";
export const GOLD = "#cc923b";

export function timeAgo(date: Date): string {
  const s = Math.max(1, Math.floor((Date.now() - date.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return date.toLocaleDateString("en-ZM", { day: "numeric", month: "short" });
}

/** Green "↑ +2" delta chip from the mockup stat cards. */
export function DeltaPill({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
      <span aria-hidden>↑</span> {text}
    </span>
  );
}

/**
 * Business identity card: emblem/avatar, business name + verification
 * badge, plan line with crown, status pill — links to the profile area.
 */
export function BizCard({
  name,
  planLabel,
  verified,
  href,
  avatarUrl,
  emblemSrc = "/logo-emblem.png?v=5",
  statusLabel,
}: {
  name: string;
  planLabel?: string | null;
  verified: boolean;
  href: string;
  avatarUrl?: string | null;
  emblemSrc?: string;
  statusLabel?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-white shadow-lift transition active:scale-[0.99]"
      style={{ background: `linear-gradient(135deg, #0a203a 0%, ${NAVY} 100%)` }}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#061f39] ring-2 ring-white/20">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={emblemSrc} alt="" className="h-7 w-auto" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="truncate text-[16px] font-bold leading-tight">{name}</span>
          {verified && <BadgeCheck size={16} className="shrink-0 text-[#1a84dd]" fill="#1a84dd" stroke="#fff" />}
        </span>
        {planLabel && (
          <span className="mt-0.5 flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: GOLD }}>
            <Crown size={12} className="shrink-0" fill={GOLD} stroke="none" />
            <span className="truncate">{planLabel}</span>
          </span>
        )}
      </span>
      <span
        className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-[3px] text-[10.5px] font-bold ${
          verified ? "bg-emerald-500/90 text-white" : "bg-amber-400/90 text-amber-950"
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${verified ? "bg-emerald-200" : "bg-amber-100"}`} />
        {statusLabel ?? (verified ? "Active" : "Pending")}
      </span>
      <ChevronRight size={16} className="shrink-0 text-white/70" />
    </Link>
  );
}

/** Navy hero banner with photo backdrop and the orange pill CTA. */
export function WelcomeBanner({
  firstName,
  sub,
  ctaLabel,
  ctaHref,
  image,
}: {
  firstName: string;
  sub: string;
  ctaLabel: string;
  ctaHref: string;
  image: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl shadow-lift" style={{ background: NAVY }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" className="absolute inset-y-0 right-0 h-full w-[62%] object-cover" />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(90deg, #061f39 0%, #061f39 34%, rgba(6,31,57,0.72) 55%, rgba(6,31,57,0.18) 100%)" }}
      />
      <div className="relative flex flex-col items-start gap-1 px-5 py-5 sm:py-6">
        <p className="text-[15px] font-medium text-white/90">Welcome back,</p>
        <p className="-mt-0.5 text-[30px] font-extrabold leading-none text-white">{firstName}!</p>
        <p className="mt-1 max-w-[240px] text-[13px] leading-snug text-white/80">{sub}</p>
        <Link
          href={ctaHref}
          className="mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-[13px] font-bold text-white shadow-lift transition active:scale-95"
          style={{ background: CTA_ORANGE }}
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/25 text-[11px] font-black">+</span>
          {ctaLabel}
        </Link>
      </div>
    </div>
  );
}

export interface StatDef {
  label: string;
  value: string | number;
  delta?: string;
  icon: ReactNode;
  /** icon colour from the mockup: blue/green/orange/violet */
  color: string;
}

/** The 2×2 (mobile) / 4-up (desktop) white stat cards. */
export function StatsRow({ stats }: { stats: StatDef[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col items-center rounded-2xl bg-white px-2 py-3.5 text-center shadow-card">
          <span className="flex h-8 items-center justify-center">{s.icon}</span>
          <span className="mt-1.5 text-[26px] font-extrabold leading-none text-ink-900">{s.value}</span>
          <span className="mt-1 text-[11px] font-medium leading-none text-ink-500">{s.label}</span>
          {s.delta ? <span className="mt-1.5"><DeltaPill text={s.delta} /></span> : <span className="mt-1.5 h-[18px]" />}
        </div>
      ))}
    </div>
  );
}

export interface ActionDef {
  label: string;
  href: string;
  icon: ReactNode;
}

/** 2×3 white quick-action cards with blue icons and chevrons. */
export function QuickActions({ actions }: { actions: ActionDef[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {actions.map((a) => (
        <Link
          key={a.label}
          href={a.href}
          className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-card transition active:scale-[0.97]"
        >
          <span className="shrink-0">{a.icon}</span>
          <span className="min-w-0 flex-1 text-[12.5px] font-semibold leading-tight text-ink-800">{a.label}</span>
          <ChevronRight size={15} className="shrink-0 text-ink-300" />
        </Link>
      ))}
    </div>
  );
}

/** Dark-headed list card ("Recent Listings", "Latest Enquiries", ...). */
export function Section({
  title,
  icon,
  viewAllHref,
  viewAllLabel = "View All",
  children,
}: {
  title: string;
  icon: ReactNode;
  viewAllHref: string;
  viewAllLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="flex items-center gap-2 px-4 py-3" style={{ background: NAVY }}>
        <span className="text-white/90">{icon}</span>
        <h2 className="text-[14px] font-bold text-white">{title}</h2>
        <Link
          href={viewAllHref}
          className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-white/85 active:scale-95"
        >
          {viewAllLabel} <ArrowRight size={14} />
        </Link>
      </div>
      <div className="divide-y divide-ink-100">{children}</div>
    </div>
  );
}

export function SectionEmpty({ text }: { text: string }) {
  return <p className="px-4 py-5 text-center text-[13px] text-ink-400">{text}</p>;
}

export function AvatarInitials({ name, className = "" }: { name: string; className?: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "?";
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${className}`} style={{ background: LINK_BLUE }}>
      {initials}
    </span>
  );
}

export function LocationLine({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] text-ink-400">
      <MapPin size={11} /> {text}
    </span>
  );
}
