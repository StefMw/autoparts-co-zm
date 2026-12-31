import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { UserRole } from "@prisma/client";
import {
  LayoutDashboard, Package, MessageSquare, SearchCheck, CalendarDays, CreditCard,
  Coins, Megaphone, Truck, Wrench, Store, ShieldCheck, Star, Bookmark, Settings,
  Bell, Car, Building2, ClipboardList, ChevronRight, BarChart3 } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { DashboardAppShell, type ShellNavItem } from "@/components/site/dashboard-app-shell";

interface NavItem { href: string; label: string; icon: string; roles: UserRole[]; badge?: number }

// Icon lookup for the desktop sidebar (icons are referenced by name so the
// same serialisable data drives the mobile app shell).
const ICONS: Record<string, typeof Package> = {
  LayoutDashboard, Package, MessageSquare, SearchCheck, CalendarDays, CreditCard,
  Coins, Megaphone, Truck, Wrench, Store, ShieldCheck, Star, Bookmark, Settings,
  Bell, Car, Building2, ClipboardList, BarChart3,
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const unreadMessages = await prisma.conversation.count({
    where: {
      OR: [{ buyerId: user.id }, { sellerUserId: user.id }],
      ...(user.role === "BUYER" ? { buyerUnread: { gt: 0 } } : { sellerUnread: { gt: 0 } }),
    },
  });
  const unreadNotifications = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  const pendingQuotes = ["SELLER", "BREAKING_YARD"].includes(user.role)
    ? await prisma.partsRequest.count({ where: { status: "OPEN" } })
    : 0;
  const pendingBookings = ["MECHANIC", "GARAGE"].includes(user.role)
    ? await prisma.booking.count({ where: { OR: [{ mechanicId: user.mechanicProfile?.id }, { garageId: user.garageProfile?.id }], status: { in: ["PENDING", "QUOTED"] } } })
    : 0;

  const NAV: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: "LayoutDashboard", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET", "ADMIN"] },
    { href: "/dashboard/listings", label: "My listings", icon: "Package", roles: ["SELLER", "BREAKING_YARD"] },
    { href: "/dashboard/listings/new", label: "Post an ad", icon: "ClipboardList", roles: ["SELLER", "BREAKING_YARD"] },
    { href: "/dashboard/yard", label: "Donor vehicles", icon: "Truck", roles: ["BREAKING_YARD"] },
    { href: "/dashboard/services", label: "Services & calendar", icon: "Wrench", roles: ["MECHANIC", "GARAGE"] },
    { href: "/dashboard/bookings", label: "Bookings", icon: "CalendarDays", roles: ["BUYER", "MECHANIC", "GARAGE"], badge: pendingBookings || undefined },
    { href: "/dashboard/requests", label: "Parts requests", icon: "SearchCheck", roles: ["SELLER", "BREAKING_YARD"], badge: pendingQuotes || undefined },
    { href: "/dashboard/my-requests", label: "My requests", icon: "SearchCheck", roles: ["BUYER", "FLEET"] },
    { href: "/dashboard/fleet", label: "Fleet requests", icon: "Truck", roles: ["FLEET"] },
    { href: "/dashboard/messages", label: "Messages", icon: "MessageSquare", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"], badge: unreadMessages || undefined },
    { href: "/dashboard/analytics", label: "Analytics", icon: "BarChart3", roles: ["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"] },
    { href: "/dashboard/leads", label: "Lead credits", icon: "Coins", roles: ["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"] },
    { href: "/dashboard/ads", label: "Advertising", icon: "Megaphone", roles: ["BUYER", "SELLER", "BREAKING_YARD", "FLEET", "MECHANIC", "GARAGE"] },
    { href: "/dashboard/billing", label: "Billing & plans", icon: "CreditCard", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"] },
    { href: "/dashboard/offers", label: "Offers", icon: "Store", roles: ["SELLER", "BREAKING_YARD"] },
    { href: "/dashboard/vehicles", label: "My vehicles", icon: "Car", roles: ["BUYER", "FLEET"] },
    { href: "/dashboard/favourites", label: "Favourites", icon: "Bookmark", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"] },
    { href: "/dashboard/saved-searches", label: "Saved searches", icon: "SearchCheck", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET"] },
    { href: "/dashboard/verification", label: "Verification", icon: "ShieldCheck", roles: ["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"] },
    { href: "/dashboard/reviews", label: "Reviews", icon: "Star", roles: ["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"] },
    { href: "/notifications", label: "Notifications", icon: "Bell", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET", "ADMIN"], badge: unreadNotifications || undefined },
    { href: "/dashboard/storefront", label: "Storefront", icon: "Building2", roles: ["SELLER"] },
    { href: "/dashboard/settings", label: "Settings", icon: "Settings", roles: ["BUYER", "SELLER", "MECHANIC", "GARAGE", "BREAKING_YARD", "FLEET", "ADMIN"] },
  ];
  const items = NAV.filter((n) => n.roles.includes(user.role));
  const shellItems: ShellNavItem[] = items.map(({ href, label, icon, badge }) => ({ href, label, icon, badge }));

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 lg:py-8">
      <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="card p-3 lg:sticky lg:top-36">
            <div className="mb-2 px-2 pt-1">
              <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
              <p className="text-xs capitalize text-ink-400">{user.role.replace("_", " ").toLowerCase()} account</p>
            </div>
            <nav className="flex flex-col gap-1" aria-label="Dashboard navigation">
              {items.map((n) => {
                const Icon = ICONS[n.icon] || Package;
                return (
                <Link
                  key={n.href}
                  href={n.href}
                  className="flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100 hover:text-ink-900"
                >
                  <Icon size={15} className="text-ink-400" />
                  {n.label}
                  {n.badge !== undefined && (
                    <span className="ml-auto rounded-full bg-brand-600 px-1.5 text-[10px] font-bold text-white">{n.badge}</span>
                  )}
                  <ChevronRight size={13} className="ml-auto text-ink-300" />
                </Link>
                );
              })}
            </nav>
            {user.role === "ADMIN" && (
              <Link href="/admin" className="mt-2 flex items-center gap-2 border-t border-ink-100 px-2.5 pt-3 text-sm font-medium text-brand-700 hover:text-brand-800">
                Admin panel <ChevronRight size={13} />
              </Link>
            )}
            <form action={logoutAction} className="border-t border-ink-100 pt-2">
              <button className="w-full rounded-md px-2.5 py-2 text-left text-sm text-ink-500 hover:bg-ink-100 hover:text-ink-800" type="submit">
                Log out
              </button>
            </form>
          </div>
        </aside>
        <DashboardAppShell
          user={{ name: user.name, roleLabel: user.role.replace("_", " ").toLowerCase(), avatarUrl: user.avatarUrl }}
          items={shellItems}
          isAdmin={user.role === "ADMIN"}
        >
          {children}
        </DashboardAppShell>
      </div>
    </div>
  );
}
