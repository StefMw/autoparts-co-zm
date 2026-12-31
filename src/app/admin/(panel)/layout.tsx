import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, adminAccess } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import {
  LayoutDashboard, Users, Package, SearchCheck, CalendarDays, ShieldCheck, CreditCard,
  Coins, Megaphone, FolderTree, FileText, Flag, Star, ScrollText, Mail, Cog, ChevronRight, FlaskConical,
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, area: null, superOnly: false },
  { href: "/admin/users", label: "Users", icon: Users, area: "users", superOnly: false },
  { href: "/admin/listings", label: "Listings", icon: Package, area: "listings", superOnly: false },
  { href: "/admin/requests", label: "Requests", icon: SearchCheck, area: "requests", superOnly: false },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarDays, area: "bookings", superOnly: false },
  { href: "/admin/verification", label: "Verification", icon: ShieldCheck, area: "verification", superOnly: false },
  { href: "/admin/payments", label: "Payment Management", icon: CreditCard, area: "payments", superOnly: false },
  { href: "/admin/emails", label: "Email centre", icon: Mail, area: null, superOnly: false },
  { href: "/admin/system-tests", label: "Integration tests", icon: FlaskConical, area: null, superOnly: false },
  { href: "/admin/monetization", label: "Monetization", icon: Coins, area: "monetization", superOnly: false },
  { href: "/admin/ads", label: "Advertising", icon: Megaphone, area: "ads", superOnly: false },
  { href: "/admin/taxonomy", label: "Categories & data", icon: FolderTree, area: "categories", superOnly: false },
  { href: "/admin/cms", label: "CMS & content", icon: FileText, area: "cms", superOnly: false },
  { href: "/admin/reviews", label: "Reviews & reports", icon: Flag, area: "reviews", superOnly: false },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, area: null, superOnly: false },
  { href: "/admin/messages", label: "Message log", icon: Mail, area: null, superOnly: false },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const areas = adminAccess(user.adminRole);
  const can = (area: string | null) => !area || areas.includes("*") || areas.includes(area);
  const items = NAV.filter((n) => can(n.area));

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6">
      <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-8">
        <aside className="mb-4 lg:mb-0">
          <div className="card p-3 lg:sticky lg:top-36">
            <div className="mb-2 px-2 pt-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-900"><Cog size={14} className="text-brand-600" /> Admin panel</p>
              <p className="text-xs text-ink-400">{user.name} · {(user.adminRole || "").replace("_", " ").toLowerCase()}</p>
            </div>
            <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col lg:overflow-visible" aria-label="Admin navigation">
              {items.map((n) => (
                <Link key={n.href} href={n.href} className="flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 hover:text-ink-900">
                  <n.icon size={15} className="text-ink-400" /> {n.label}
                  <ChevronRight size={13} className="ml-auto hidden text-ink-300 lg:block" />
                </Link>
              ))}
            </nav>
            <div className="mt-2 border-t border-ink-100 pt-2">
              <Link href="/dashboard" className="block rounded-md px-2.5 py-2 text-sm text-ink-500 hover:bg-ink-100 hover:text-ink-800">← Back to dashboard</Link>
            </div>
            <form action={logoutAction}>
              <button className="w-full rounded-md px-2.5 py-2 text-left text-sm text-ink-500 hover:bg-ink-100 hover:text-ink-800" type="submit">Log out</button>
            </form>
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
