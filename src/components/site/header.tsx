import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ButtonLink } from "@/components/ui";
import { logoutAction } from "@/app/actions/auth";
import { SearchBar } from "./search-bar";
import { NotificationsBell } from "./notifications-bell";
import { Cog, LayoutDashboard, LogOut, PlusCircle, Store } from "lucide-react";

const NAV = [
  { href: "/spare-parts", label: "Spare Parts" },
  { href: "/breaking-yards", label: "Breaking Yards" },
  { href: "/mechanics", label: "Find a Mechanic" },
  { href: "/garages", label: "Garages" },
  { href: "/request-a-part", label: "Request a Part" },
  { href: "/fleet", label: "Fleet" },
  { href: "/pricing", label: "Sell" },
];

/**
 * Brand header, styled to match the official Autoparts.co.zm logo artwork:
 * near-black chrome with the white/orange wordmark, orange accents and
 * translucent search field - exactly the visual language of the brand mark.
 */
export async function Header() {
  const user = await getCurrentUser();
  let unread = 0;
  if (user) {
    unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  }

  return (
    <header className="app-header sticky top-0 z-40 border-b border-white/10 bg-[#020617]/95 shadow-[0_1px_14px_-6px_rgba(0,0,0,0.65)] backdrop-blur supports-[backdrop-filter]:bg-[#020617]/90">
      {/* top bar - desktop only (mobile keeps a compact app chrome) */}
      <div className="hidden border-b border-white/5 bg-black sm:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 text-xs">
          <p className="text-white/55">
            Zambia&apos;s automotive marketplace - spare parts, breaking yards &amp; mechanics in all 10 provinces
          </p>
          <div className="flex items-center gap-4">
            <Link href="/directory" className="text-white/55 hover:text-white">Business Directory</Link>
            <Link href="/pricing" className="text-white/55 hover:text-white">Pricing</Link>
            <Link href="/blog" className="text-white/55 hover:text-white">Guides</Link>
            <Link href="/p/contact" className="text-white/55 hover:text-white">Support</Link>
          </div>
        </div>
      </div>

      {/* main bar - single compact app chrome on mobile, full bar on desktop */}
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Autoparts.co.zm home">
          <Image
            src="/logo.png?v=5"
            alt="Autoparts.co.zm - Zambia's automotive marketplace"
            width={944}
            height={168}
            priority
            className="h-9 w-auto sm:h-11"
          />
        </Link>

        <div className="hidden flex-1 lg:block">
          <SearchBar compact onDark />
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          {user ? (
            <>
              <NotificationsBell initialUnread={unread} onDark />
              <Link
                href="/dashboard/listings/new"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-brand-400 transition active:scale-95 hover:bg-white/10 sm:hidden"
                aria-label="Post an ad"
              >
                <PlusCircle size={19} />
              </Link>
              <ButtonLink href="/dashboard/listings/new" size="sm" className="hidden sm:inline-flex">
                <PlusCircle size={15} /> Post an Ad
              </ButtonLink>
              <Link
                href="/dashboard"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition active:scale-95 hover:bg-white/15 sm:h-auto sm:w-auto sm:px-2.5 sm:py-1.5"
                aria-label="My dashboard"
              >
                <LayoutDashboard size={16} className="text-brand-400" />
                <span className="hidden md:ml-2 md:inline md:text-sm md:font-medium">{user.name.split(" ")[0]}</span>
              </Link>
              {user.role === "ADMIN" && (
                <Link href="/admin" className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white/80 hover:bg-white/10 md:flex" aria-label="Admin">
                  <Cog size={15} />
                </Link>
              )}
              <form action={logoutAction}>
                <button className="hidden h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white sm:flex" aria-label="Log out" title="Log out">
                  <LogOut size={15} />
                </button>
              </form>
            </>
          ) : (
            <>
              <ButtonLink href="/login" size="sm" className="text-white/85 hover:bg-white/10">Login</ButtonLink>
              <ButtonLink href="/register" size="sm" className="hidden border-white/20 bg-white/10 text-white hover:bg-white/15 md:inline-flex">Register</ButtonLink>
              <ButtonLink href="/register?role=SELLER" size="sm">
                <Store size={15} />
                <span className="hidden sm:inline">Sell / Register</span>
                <span className="sm:hidden">Sell</span>
              </ButtonLink>
            </>
          )}
        </div>
      </div>

      {/* mobile search row - full-width, app style */}
      <div className="border-t border-white/10 bg-black px-3 py-2 lg:hidden">
        <SearchBar compact onDark />
      </div>

      {/* nav row (desktop) */}
      <div className="hidden border-t border-white/10 bg-black lg:block">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-1.5 overflow-x-auto no-scrollbar">
          <nav className="flex items-center gap-1 text-sm font-medium text-white/70" aria-label="Main navigation">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-2.5 py-1.5 hover:bg-white/10 hover:text-white">
                {n.label}
              </Link>
            ))}
            <Link href="/directory" className="whitespace-nowrap rounded-md px-2.5 py-1.5 font-semibold text-brand-400 hover:bg-white/10">
              Directory
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
