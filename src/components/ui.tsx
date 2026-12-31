import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// ---------- Button ----------
export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "dark" | "outline" | "ghost" | "danger"; size?: "sm" | "md" | "lg" }) {
  const v = { primary: "btn-primary", dark: "btn-dark", outline: "btn-outline", ghost: "btn-ghost", danger: "btn-danger" }[variant];
  const s = { sm: "btn-sm", md: "", lg: "btn-lg" }[size];
  return <button className={cn(v, s, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: "primary" | "dark" | "outline" | "ghost" | "danger"; size?: "sm" | "md" | "lg" }) {
  const v = { primary: "btn-primary", dark: "btn-dark", outline: "btn-outline", ghost: "btn-ghost", danger: "btn-danger" }[variant];
  const s = { sm: "btn-sm", md: "", lg: "btn-lg" }[size];
  return <Link className={cn(v, s, className)} {...props} />;
}

// ---------- Inputs ----------
export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("input", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("input", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn("input", className)} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

// ---------- Badge ----------
export function Badge({
  children,
  tone = "gray",
  className,
}: {
  children: ReactNode;
  tone?: "gray" | "green" | "amber" | "red" | "blue" | "brand" | "dark";
  className?: string;
}) {
  const tones = {
    gray: "bg-ink-100 text-ink-700",
    green: "bg-green-100 text-green-800",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-800",
    brand: "bg-brand-100 text-brand-800",
    dark: "bg-ink-900 text-white",
  };
  return <span className={cn("chip", tones[tone], className)}>{children}</span>;
}

export function VerifiedBadge({ label = "Verified" }: { label?: string }) {
  return (
    <span className="chip bg-blue-50 text-blue-700 border border-blue-200">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 1l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V4h4l3-3z" /><path d="M9.6 16.2l-3.1-3.1 1.4-1.4 1.7 1.7 4.5-4.5 1.4 1.4-5.9 5.9z" fill="#fff" /></svg>
      {label}
    </span>
  );
}

// ---------- Card ----------
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("card", className)}>{children}</div>;
}

// ---------- Stat ----------
export function Stat({
  label,
  value,
  sub,
  icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  icon?: ReactNode;
  tone?: "brand" | "green" | "blue" | "amber" | "red" | "dark";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-700",
    green: "bg-green-50 text-green-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
    dark: "bg-ink-100 text-ink-700",
  };
  return (
    <div className="card p-4 flex items-start gap-3">
      {icon && <div className={cn("rounded-lg p-2.5 shrink-0", tones[tone])}>{icon}</div>}
      <div className="min-w-0">
        <div className="text-sm text-ink-500">{label}</div>
        <div className="text-2xl font-bold text-ink-900 leading-tight">{value}</div>
        {sub && <div className="text-xs text-ink-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

// ---------- Empty state ----------
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 p-10 text-center">
      {icon && <div className="text-ink-300">{icon}</div>}
      <h3 className="text-base font-semibold text-ink-900">{title}</h3>
      {description && <p className="max-w-md text-sm text-ink-500">{description}</p>}
      {action}
    </div>
  );
}

// ---------- Stars ----------
export function Stars({ rating, count, size = 14 }: { rating: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1" title={count ? `${count} reviews` : undefined}>
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i <= Math.round(rating) ? "#f59e0b" : "#e2e8f0"}>
            <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" />
          </svg>
        ))}
      </span>
      <span className="text-xs font-medium text-ink-500">{rating ? rating.toFixed(1) : "New"}</span>
      {count !== undefined && count > 0 && <span className="text-xs text-ink-400">({count})</span>}
    </span>
  );
}

// ---------- Pagination ----------
export function Pagination({ page, pages, basePath, query = {} }: { page: number; pages: number; basePath: string; query?: Record<string, string | string[] | undefined> }) {
  if (pages <= 1) return null;
  const build = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      // Multi-value filters (e.g. condition=USED&condition=BRAND_NEW) must be
      // appended per value — joining them breaks the filter on page 2+.
      if (Array.isArray(v)) v.forEach((item) => item && q.append(k, item));
      else if (v) q.set(k, v);
    }
    q.set("page", String(p));
    return `${basePath}?${q.toString()}`;
  };
  const window: number[] = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) window.push(p);
  return (
    <nav className="flex items-center justify-center gap-1.5 py-6" aria-label="Pagination">
      {page > 1 && <ButtonLink href={build(page - 1)} variant="outline" size="sm">Previous</ButtonLink>}
      {window[0] > 1 && <span className="px-1 text-ink-400">…</span>}
      {window.map((p) => (
        <Link
          key={p}
          href={build(p)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium",
            p === page ? "bg-brand-600 text-white" : "bg-white border border-ink-200 text-ink-700 hover:bg-ink-50"
          )}
        >
          {p}
        </Link>
      ))}
      {window[window.length - 1] < pages && <span className="px-1 text-ink-400">…</span>}
      {page < pages && <ButtonLink href={build(page + 1)} variant="outline" size="sm">Next</ButtonLink>}
    </nav>
  );
}

// ---------- Alert ----------
export function Alert({ tone = "info", children }: { tone?: "info" | "success" | "warning" | "error"; children: ReactNode }) {
  const tones = {
    info: "bg-blue-50 border-blue-200 text-blue-800",
    success: "bg-green-50 border-green-200 text-green-800",
    warning: "bg-amber-50 border-amber-200 text-amber-800",
    error: "bg-red-50 border-red-200 text-red-700",
  };
  return <div className={cn("rounded-lg border px-4 py-3 text-sm", tones[tone])}>{children}</div>;
}

// ---------- Tabs (server-side link tabs) ----------
export function Tabs({ tabs, current }: { tabs: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-ink-200">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "whitespace-nowrap px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px",
            t.key === current
              ? "border-brand-600 text-brand-700"
              : "border-transparent text-ink-500 hover:text-ink-800"
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="ml-1.5 rounded-full bg-ink-100 px-1.5 py-0.5 text-xs text-ink-600">{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}

// ---------- Status badge for bookings/payments etc ----------
export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: Parameters<typeof Badge>[0]["tone"]; label: string }> = {
    ACTIVE: { tone: "green", label: "Active" },
    PENDING: { tone: "amber", label: "Pending" },
    PENDING_APPROVAL: { tone: "amber", label: "Pending approval" },
    AWAITING_VERIFICATION: { tone: "amber", label: "Awaiting verification" },
    PROCESSING: { tone: "blue", label: "Processing" },
    COMPLETED: { tone: "green", label: "Completed" },
    CONFIRMED: { tone: "green", label: "Confirmed" },
    ACCEPTED: { tone: "blue", label: "Accepted" },
    QUOTED: { tone: "blue", label: "Quoted" },
    IN_PROGRESS: { tone: "blue", label: "In progress" },
    REJECTED: { tone: "red", label: "Rejected" },
    REJECTED_BY: { tone: "red", label: "Rejected" },
    CANCELLED: { tone: "gray", label: "Cancelled" },
    EXPIRED: { tone: "gray", label: "Expired" },
    PAUSED: { tone: "gray", label: "Paused" },
    SOLD: { tone: "dark", label: "Sold" },
    FAILED: { tone: "red", label: "Failed" },
    REFUNDED: { tone: "gray", label: "Refunded" },
    SUSPENDED: { tone: "red", label: "Suspended" },
    BANNED: { tone: "red", label: "Banned" },
    VERIFIED: { tone: "green", label: "Verified" },
    OPEN: { tone: "amber", label: "Open" },
    FULFILLED: { tone: "green", label: "Fulfilled" },
    CLOSED: { tone: "gray", label: "Closed" },
    DUE: { tone: "amber", label: "Due" },
    PAID: { tone: "green", label: "Paid" },
    WAIVED: { tone: "gray", label: "Waived" },
    UNPAID: { tone: "amber", label: "Unpaid" },
    DISPUTED: { tone: "red", label: "Disputed" },
    RESERVED: { tone: "amber", label: "Reserved" },
    AVAILABLE: { tone: "green", label: "Available" },
    ENDED: { tone: "gray", label: "Ended" },
    PAUSED_REVIEW: { tone: "amber", label: "Pending review" },
  };
  const v = map[status] || { tone: "gray" as const, label: status.replaceAll("_", " ").toLowerCase() };
  return <Badge tone={v.tone}>{v.label}</Badge>;
}

// ---------- Condition label ----------
export function conditionLabel(c: string): string {
  const map: Record<string, string> = {
    BRAND_NEW: "Brand new",
    USED: "Used",
    REFURBISHED: "Refurbished",
    RECONDITIONED: "Reconditioned",
    DAMAGED_PARTS: "Damaged / for parts",
  };
  return map[c] || c;
}

export function originLabel(o: string): string {
  const map: Record<string, string> = { GENUINE_OEM: "Genuine OEM", AFTERMARKET: "Aftermarket", EITHER: "Genuine or aftermarket" };
  return map[o] || o;
}
