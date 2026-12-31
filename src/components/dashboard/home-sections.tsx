// Role-specific mobile dashboard homes, following the approved
// seller-dashboard concept: business identity card, welcome banner,
// stat cards with weekly deltas, quick actions, and dark-headed list
// sections. Every figure is loaded from the logged-in user's real
// account data, with different layouts per account type.
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { activePlan, listingUsage } from "@/lib/subscriptions";
import { formatKwacha } from "@/lib/money";
import {
  Package, MessageCircle, CalendarDays, Eye, BarChart3, CreditCard, Megaphone,
  Settings, SearchCheck, Truck, Store, Car, Bookmark, Tag, Users, ShieldCheck,
  LayoutDashboard, ClipboardList, Wrench, BadgeCheck, Coins,
} from "lucide-react";
import {
  BizCard, WelcomeBanner, StatsRow, QuickActions, Section, SectionEmpty,
  AvatarInitials, LocationLine, timeAgo,
  type StatDef, type ActionDef,
} from "./mobile-blocks";

export type DashUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

const WEEK = 7 * 24 * 3600_000;
const ICON_BLUE = "#1284ff";
const ICON_GREEN = "#25c06b";
const ICON_ORANGE = "#f86b18";
const ICON_VIOLET = "#7c4af1";

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

function pct(cur: number, prev: number): string | undefined {
  if (prev === 0) return cur > 0 ? `+100%` : undefined;
  if (cur === prev) return undefined;
  const p = Math.round(((cur - prev) / prev) * 100);
  return p > 0 ? `+${p}%` : `${p}%`;
}

function delta(cur: number, prev: number): string | undefined {
  if (cur <= 0) return undefined;
  const d = cur - prev;
  if (d === 0) return undefined;
  return d >= 0 ? `+${d}` : String(d);
}

function ListingStatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    ACTIVE: ["Active", "bg-emerald-100 text-emerald-700"],
    PENDING_APPROVAL: ["Pending", "bg-amber-100 text-amber-700"],
    SOLD: ["Sold", "bg-ink-100 text-ink-500"],
    PAUSED: ["Paused", "bg-ink-100 text-ink-500"],
    EXPIRED: ["Expired", "bg-ink-100 text-ink-500"],
    REJECTED: ["Rejected", "bg-red-100 text-red-600"],
    DRAFT: ["Draft", "bg-ink-100 text-ink-500"],
  };
  const [label, cls] = map[status] ?? [status, "bg-ink-100 text-ink-500"];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>
      {status === "ACTIVE" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
      {label}
    </span>
  );
}

function RequestStatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    OPEN: ["Open", "bg-emerald-100 text-emerald-700"],
    QUOTED: ["Quoted", "bg-blue-100 text-blue-700"],
    FULFILLED: ["Fulfilled", "bg-ink-100 text-ink-500"],
    CLOSED: ["Closed", "bg-ink-100 text-ink-500"],
    CANCELLED: ["Cancelled", "bg-ink-100 text-ink-500"],
  };
  const [label, cls] = map[status] ?? [status, "bg-ink-100 text-ink-500"];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${cls}`}>{label}</span>;
}

function bookingWhen(date: Date | null): string {
  if (!date) return "To be scheduled";
  return `${date.toLocaleDateString("en-ZM", { weekday: "short", day: "numeric", month: "short", year: "numeric" })} • ${date.toLocaleTimeString("en-ZM", { hour: "numeric", minute: "2-digit" })}`;
}

// ---------------------------------------------------------------------------
// SELLER / BREAKING YARD — the approved concept, live account data
// ---------------------------------------------------------------------------
export async function SellerHome({ user }: { user: DashUser }) {
  const isYard = user.role === "BREAKING_YARD";
  const profileId = isYard ? user.yardProfile?.id : user.sellerProfile?.id;
  const own = profileId ? (isYard ? { yardId: profileId } : { sellerId: profileId }) : { id: { in: [] as string[] } };
  const profile = isYard ? user.yardProfile : user.sellerProfile;
  const now = new Date();
  const weekAgo = new Date(now.getTime() - WEEK);
  const prevStart = new Date(now.getTime() - 2 * WEEK);

  const [usage, plan, active, total, newListings, viewsAgg, viewsWeek, viewsPrev, convTotal, convWeek, convPrev, offersTotal, offersWeek, offersPrev, recentListings, enquiries, openRequests] = await Promise.all([
    listingUsage(user.id),
    activePlan(user.id, "SELLER"),
    prisma.product.count({ where: { ...own, status: "ACTIVE" } }),
    prisma.product.count({ where: { ...own } }),
    prisma.product.count({ where: { ...own, createdAt: { gte: weekAgo } } }),
    prisma.product.aggregate({ where: { ...own }, _sum: { views: true } }),
    prisma.listingViewLog.count({ where: { product: own, day: { gte: weekAgo } } }),
    prisma.listingViewLog.count({ where: { product: own, day: { gte: prevStart, lt: weekAgo } } }),
    prisma.conversation.count({ where: { sellerUserId: user.id } }),
    prisma.conversation.count({ where: { sellerUserId: user.id, createdAt: { gte: weekAgo } } }),
    prisma.conversation.count({ where: { sellerUserId: user.id, createdAt: { gte: prevStart, lt: weekAgo } } }),
    prisma.offer.count({ where: { product: own } }),
    prisma.offer.count({ where: { product: own, createdAt: { gte: weekAgo } } }),
    prisma.offer.count({ where: { product: own, createdAt: { gte: prevStart, lt: weekAgo } } }),
    prisma.product.findMany({
      where: { ...own },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, title: true, slug: true, price: true, priceType: true, status: true, views: true, createdAt: true, town: { select: { name: true } }, images: { take: 1, orderBy: { sortOrder: "asc" } } },
    }),
    prisma.conversation.findMany({
      where: { sellerUserId: user.id },
      orderBy: { lastMessageAt: "desc" },
      take: 3,
      include: { buyer: { select: { name: true, avatarUrl: true } }, messages: { take: 1, orderBy: { createdAt: "desc" }, select: { body: true } } },
    }),
    prisma.partsRequest.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, ref: true, title: true, quotedCount: true, createdAt: true, town: { select: { name: true } } },
    }),
  ]);

  const verified = !!(profile?.isVerified);
  const planLabel = plan ? plan.planName : "Free plan";
  const stats: StatDef[] = [
    { label: "Active Listings", value: active, delta: delta(newListings, 0), color: ICON_BLUE, icon: <Package size={26} style={{ color: ICON_BLUE }} strokeWidth={2} /> },
    { label: "New Enquiries", value: convTotal, delta: delta(convWeek, convPrev), color: ICON_GREEN, icon: <MessageCircle size={26} style={{ color: ICON_GREEN }} strokeWidth={2} /> },
    { label: isYard ? "Donor Vehicles" : "Offers", value: isYard ? await prisma.donorVehicle.count({ where: { yardId: profileId ?? "" } }) : offersTotal, delta: isYard ? undefined : delta(offersWeek, offersPrev), color: ICON_ORANGE, icon: <CalendarDays size={26} style={{ color: ICON_ORANGE }} strokeWidth={2.2} /> },
    { label: "Total Views", value: compact(viewsAgg._sum.views || 0), delta: pct(viewsWeek, viewsPrev), color: ICON_VIOLET, icon: <Eye size={26} style={{ color: ICON_VIOLET }} strokeWidth={2} /> },
  ];
  void total;

  const actions: ActionDef[] = [
    { label: isYard ? "Yard Parts" : "Manage Listings", href: "/dashboard/listings", icon: <Package size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Bookings & Offers", href: "/dashboard/offers", icon: <CalendarDays size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "View Analytics", href: "/dashboard/analytics", icon: <BarChart3 size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Subscription Plan", href: "/dashboard/billing", icon: <CreditCard size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Boost Listings", href: "/dashboard/ads", icon: <Megaphone size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Business Settings", href: "/dashboard/settings", icon: <Settings size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
  ];
  if (isYard) actions[1] = { label: "Donor Vehicles", href: "/dashboard/yard", icon: <Truck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> };

  return (
    <>
      <BizCard name={(isYard ? user.yardProfile?.name : user.sellerProfile?.businessName) ?? user.name} planLabel={planLabel} verified={verified} href="/dashboard/verification" avatarUrl={profile?.logoUrl} />
      <WelcomeBanner
        firstName={user.name.split(" ")[0]}
        sub="Here's your business overview for today."
        ctaLabel="Post a New Ad"
        ctaHref="/dashboard/listings/new"
        image="/demo/parts/donor-yard-4.jpg"
      />
      <StatsRow stats={stats} />
      <QuickActions actions={actions} />

      <Section title="Recent Listings" icon={<Tag size={16} />} viewAllHref="/dashboard/listings">
        {recentListings.length === 0 && <SectionEmpty text="No listings yet - post your first advert to reach buyers across Zambia." />}
        {recentListings.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-3.5 py-3">
            {p.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.images[0].url} alt="" className="h-14 w-16 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="flex h-14 w-16 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-300"><Package size={18} /></span>
            )}
            <div className="min-w-0 flex-1">
              <Link href={`/listing/${p.slug}`} className="block truncate text-[14px] font-bold text-ink-900">{p.title}</Link>
              <p className="mt-0.5 text-[12px] text-ink-500">
                {formatKwacha(p.price)} <span className="text-ink-300">•</span>{" "}
                {p.status === "ACTIVE" ? <span className="font-semibold text-emerald-600">In Stock</span> : <ListingStatusPill status={p.status} />}
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <LocationLine text={p.town?.name ?? "Zambia"} />
                <ListingStatusPill status={p.status} />
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-ink-500"><Eye size={12} /> {p.views} views</span>
              <Link href="/dashboard/listings" className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[12px] font-semibold transition active:scale-95" style={{ borderColor: ICON_BLUE, color: ICON_BLUE }}>
                <span aria-hidden>✎</span> Manage
              </Link>
            </div>
          </div>
        ))}
      </Section>

      <Section title="Latest Enquiries" icon={<MessageCircle size={16} />} viewAllHref="/dashboard/messages">
        {enquiries.length === 0 && <SectionEmpty text="No buyer enquiries yet - boosted listings get up to 3x more messages." />}
        {enquiries.map((c) => (
          <Link key={c.id} href="/dashboard/messages" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            {c.buyer.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.buyer.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <AvatarInitials name={c.buyer.name} />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{c.buyer.name}</p>
              <p className="truncate text-[12px] text-ink-400">{c.messages[0]?.body ?? "New conversation"}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[10.5px] text-ink-400">{timeAgo(c.lastMessageAt)}</span>
              {c.sellerUnread > 0 && <span className="h-2 w-2 rounded-full" style={{ background: ICON_BLUE }} />}
            </div>
          </Link>
        ))}
      </Section>

      <Section title="Open Part Requests" icon={<SearchCheck size={16} />} viewAllHref="/dashboard/requests">
        {openRequests.length === 0 && <SectionEmpty text="No open requests in the network right now." />}
        {openRequests.map((r) => (
          <Link key={r.id} href="/dashboard/requests" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500"><SearchCheck size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{r.title}</p>
              <p className="text-[11.5px] text-ink-400">{r.ref} · {r.town?.name ?? "Zambia"} · {r.quotedCount} quotes</p>
            </div>
            <span className="shrink-0 text-[11px] text-ink-400">{timeAgo(r.createdAt)}</span>
          </Link>
        ))}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// BUYER / FLEET
// ---------------------------------------------------------------------------
export async function BuyerHome({ user }: { user: DashUser }) {
  const isFleet = user.role === "FLEET";
  const now = new Date();
  const weekAgo = new Date(now.getTime() - WEEK);
  const prevStart = new Date(now.getTime() - 2 * WEEK);

  const [openRequests, newRequests, prevRequests, favourites, newFavs, vehicles, unreadMsgs, myRequests, bookings] = await Promise.all([
    prisma.partsRequest.count({ where: { buyerId: user.id, status: "OPEN" } }),
    prisma.partsRequest.count({ where: { buyerId: user.id, createdAt: { gte: weekAgo } } }),
    prisma.partsRequest.count({ where: { buyerId: user.id, createdAt: { gte: prevStart, lt: weekAgo } } }),
    prisma.favourite.count({ where: { userId: user.id, targetType: "PRODUCT" } }),
    prisma.favourite.count({ where: { userId: user.id, targetType: "PRODUCT", createdAt: { gte: weekAgo } } }),
    prisma.userVehicle.count({ where: { userId: user.id } }),
    prisma.conversation.count({ where: { buyerId: user.id, buyerUnread: { gt: 0 } } }),
    prisma.partsRequest.findMany({
      where: { buyerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, ref: true, title: true, status: true, quotedCount: true, createdAt: true, town: { select: { name: true } } },
    }),
    prisma.booking.findMany({
      where: { customerId: user.id, status: { in: ["PENDING", "QUOTED", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] } },
      orderBy: { scheduledFor: "asc" },
      take: 3,
      include: { category: { select: { name: true } }, mechanic: { select: { displayName: true } }, garage: { select: { name: true } } },
    }),
  ]);

  const stats: StatDef[] = [
    { label: "Open Requests", value: openRequests, delta: delta(newRequests, prevRequests), color: ICON_BLUE, icon: <SearchCheck size={26} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Saved Parts", value: favourites, delta: delta(newFavs, 0), color: ICON_VIOLET, icon: <Bookmark size={26} style={{ color: ICON_VIOLET }} strokeWidth={2} /> },
    { label: "Vehicles", value: vehicles, color: ICON_ORANGE, icon: <Car size={26} style={{ color: ICON_ORANGE }} strokeWidth={2.1} /> },
    { label: "Unread Messages", value: unreadMsgs, color: ICON_GREEN, icon: <MessageCircle size={26} style={{ color: ICON_GREEN }} strokeWidth={2} /> },
  ];

  const actions: ActionDef[] = isFleet
    ? [
        { label: "Fleet Requests", href: "/dashboard/fleet", icon: <Truck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "My Requests", href: "/dashboard/my-requests", icon: <SearchCheck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "My Vehicles", href: "/dashboard/vehicles", icon: <Car size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Bookings", href: "/dashboard/bookings", icon: <CalendarDays size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Advertising", href: "/dashboard/ads", icon: <Megaphone size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Settings", href: "/dashboard/settings", icon: <Settings size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
      ]
    : [
        { label: "My Requests", href: "/dashboard/my-requests", icon: <SearchCheck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Bookings", href: "/dashboard/bookings", icon: <CalendarDays size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "My Vehicles", href: "/dashboard/vehicles", icon: <Car size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Saved Parts", href: "/dashboard/favourites", icon: <Bookmark size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Saved Searches", href: "/dashboard/saved-searches", icon: <SearchCheck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
        { label: "Settings", href: "/dashboard/settings", icon: <Settings size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
      ];

  return (
    <>
      <BizCard name={user.name} planLabel={isFleet ? "Fleet account" : "Buyer account"} verified={!!user.phoneVerified} href="/dashboard/settings" avatarUrl={user.avatarUrl} statusLabel={isFleet ? "Fleet" : "Buyer"} />
      <WelcomeBanner
        firstName={user.name.split(" ")[0]}
        sub="Here's what's happening with your parts and bookings."
        ctaLabel="Request a Part"
        ctaHref={isFleet ? "/dashboard/fleet" : "/request-a-part"}
        image="/demo/parts/engine-2.jpg"
      />
      <StatsRow stats={stats} />
      <QuickActions actions={actions} />

      <Section title="My Parts Requests" icon={<ClipboardList size={16} />} viewAllHref="/dashboard/my-requests">
        {myRequests.length === 0 && <SectionEmpty text="No requests yet - submit one and let suppliers come to you." />}
        {myRequests.map((r) => (
          <Link key={r.id} href="/dashboard/my-requests" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500"><SearchCheck size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{r.title}</p>
              <p className="text-[11.5px] text-ink-400">{r.ref} · {r.town?.name ?? "Zambia"} · {r.quotedCount} quotes</p>
            </div>
            <RequestStatusPill status={r.status} />
          </Link>
        ))}
      </Section>

      <Section title="Upcoming Bookings" icon={<CalendarDays size={16} />} viewAllHref="/dashboard/bookings">
        {bookings.length === 0 && <SectionEmpty text="No upcoming service bookings - find a trusted mechanic in the directory." />}
        {bookings.map((b) => (
          <Link key={b.id} href="/dashboard/bookings" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500"><Wrench size={16} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{b.category.name}</p>
              <p className="text-[11.5px] text-ink-400">{bookingWhen(b.scheduledFor)} · {b.mechanic?.displayName ?? b.garage?.name ?? "Marketplace provider"}</p>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-600">Details</span>
          </Link>
        ))}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// MECHANIC / GARAGE
// ---------------------------------------------------------------------------
export async function WorkshopHome({ user }: { user: DashUser }) {
  const isMech = user.role === "MECHANIC";
  const profile = isMech ? user.mechanicProfile : user.garageProfile;
  const profileId = profile?.id;
  const bookOwn = isMech ? { mechanicId: profileId ?? "" } : { garageId: profileId ?? "" };
  const now = new Date();
  const weekAgo = new Date(now.getTime() - WEEK);
  const prevStart = new Date(now.getTime() - 2 * WEEK);

  const [pending, upcoming, completed, earnings, newWeek, prevWeek, convTotal, convWeek, plan, upcomingList, enquiries] = await Promise.all([
    prisma.booking.count({ where: { ...bookOwn, status: "PENDING" } }),
    prisma.booking.count({ where: { ...bookOwn, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] } } }),
    prisma.booking.count({ where: { ...bookOwn, status: "COMPLETED" } }),
    prisma.booking.aggregate({ where: { ...bookOwn, status: "COMPLETED" }, _sum: { finalAmount: true } }),
    prisma.booking.count({ where: { ...bookOwn, createdAt: { gte: weekAgo } } }),
    prisma.booking.count({ where: { ...bookOwn, createdAt: { gte: prevStart, lt: weekAgo } } }),
    prisma.conversation.count({ where: { sellerUserId: user.id } }),
    prisma.conversation.count({ where: { sellerUserId: user.id, createdAt: { gte: weekAgo } } }),
    activePlan(user.id, isMech ? "MECHANIC" : "GARAGE"),
    prisma.booking.findMany({
      where: { ...bookOwn, status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "PENDING"] } },
      orderBy: { scheduledFor: "asc" },
      take: 3,
      include: { category: { select: { name: true } }, customer: { select: { name: true, avatarUrl: true } } },
    }),
    prisma.conversation.findMany({
      where: { sellerUserId: user.id },
      orderBy: { lastMessageAt: "desc" },
      take: 3,
      include: { buyer: { select: { name: true, avatarUrl: true } }, messages: { take: 1, orderBy: { createdAt: "desc" }, select: { body: true } } },
    }),
  ]);

  const stats: StatDef[] = [
    { label: "New Requests", value: pending, delta: delta(newWeek, prevWeek), color: ICON_ORANGE, icon: <CalendarDays size={26} style={{ color: ICON_ORANGE }} strokeWidth={2.1} /> },
    { label: "Upcoming Jobs", value: upcoming, color: ICON_BLUE, icon: <Wrench size={26} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Completed Jobs", value: completed, delta: undefined, color: ICON_GREEN, icon: <BadgeCheck size={26} style={{ color: ICON_GREEN }} strokeWidth={2.1} /> },
    { label: "Earnings", value: formatKwacha(earnings._sum.finalAmount || 0, { compact: true }), delta: undefined, color: ICON_VIOLET, icon: <Coins size={26} style={{ color: ICON_VIOLET }} strokeWidth={2.1} /> },
  ];

  const actions: ActionDef[] = [
    { label: "Bookings", href: "/dashboard/bookings", icon: <CalendarDays size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "My Services", href: "/dashboard/services", icon: <Wrench size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "View Analytics", href: "/dashboard/analytics", icon: <BarChart3 size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Subscription Plan", href: "/dashboard/billing", icon: <CreditCard size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Boost Profile", href: "/dashboard/ads", icon: <Megaphone size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Business Settings", href: "/dashboard/settings", icon: <Settings size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
  ];

  return (
    <>
      <BizCard
        name={(isMech ? user.mechanicProfile?.displayName : user.garageProfile?.name) ?? user.name}
        planLabel={plan ? plan.planName : "Free plan"}
        verified={!!profile?.isVerified}
        href="/dashboard/verification"
        avatarUrl={user.garageProfile?.logoUrl || user.avatarUrl}
      />
      <WelcomeBanner
        firstName={user.name.split(" ")[0]}
        sub="Here's your workshop overview for today."
        ctaLabel="Manage Services"
        ctaHref="/dashboard/services"
        image="/demo/parts/engine-3.jpg"
      />
      <StatsRow stats={stats} />
      <QuickActions actions={actions} />

      <Section title="Upcoming Bookings" icon={<CalendarDays size={16} />} viewAllHref="/dashboard/bookings">
        {upcomingList.length === 0 && <SectionEmpty text="No bookings yet - a verified profile wins more customer trust." />}
        {upcomingList.map((b) => (
          <Link key={b.id} href="/dashboard/bookings" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            {b.customer.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.customer.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <AvatarInitials name={b.customer.name} />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{b.category.name}</p>
              <p className="text-[11.5px] text-ink-400">{bookingWhen(b.scheduledFor)}</p>
            </div>
            <ListingStatusPill status={b.status === "PENDING" ? "PENDING_APPROVAL" : "ACTIVE"} />
          </Link>
        ))}
      </Section>

      <Section title="Latest Enquiries" icon={<MessageCircle size={16} />} viewAllHref="/dashboard/messages">
        {enquiries.length === 0 && <SectionEmpty text="No customer messages yet." />}
        {enquiries.map((c) => (
          <Link key={c.id} href="/dashboard/messages" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            {c.buyer.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.buyer.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <AvatarInitials name={c.buyer.name} />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{c.buyer.name}</p>
              <p className="truncate text-[12px] text-ink-400">{c.messages[0]?.body ?? "New conversation"}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-[10.5px] text-ink-400">{timeAgo(c.lastMessageAt)}</span>
              {c.sellerUnread > 0 && <span className="h-2 w-2 rounded-full" style={{ background: ICON_BLUE }} />}
            </div>
          </Link>
        ))}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// ADMIN — platform overview in the same visual language
// ---------------------------------------------------------------------------
export async function AdminHome({ user }: { user: DashUser }) {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - WEEK);

  const [users, newUsers, activeListings, newListings, openBookings, pendingVerifications, latestMembers] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.product.count({ where: { status: "ACTIVE", createdAt: { gte: weekAgo } } }),
    prisma.booking.count({ where: { status: { in: ["PENDING", "ACCEPTED", "CONFIRMED"] } } }),
    prisma.businessVerification.count({ where: { status: "PENDING" } }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, role: true, createdAt: true, avatarUrl: true } }),
  ]);

  const stats: StatDef[] = [
    { label: "Total Users", value: compact(users), delta: delta(newUsers, 0), color: ICON_BLUE, icon: <Users size={26} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Active Listings", value: compact(activeListings), delta: delta(newListings, 0), color: ICON_GREEN, icon: <Package size={26} style={{ color: ICON_GREEN }} strokeWidth={2} /> },
    { label: "Open Bookings", value: openBookings, color: ICON_ORANGE, icon: <CalendarDays size={26} style={{ color: ICON_ORANGE }} strokeWidth={2.1} /> },
    { label: "Verifications", value: pendingVerifications, color: ICON_VIOLET, icon: <ShieldCheck size={26} style={{ color: ICON_VIOLET }} strokeWidth={2.1} /> },
  ];

  const actions: ActionDef[] = [
    { label: "Users", href: "/admin/users", icon: <Users size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Listings", href: "/admin/listings", icon: <Package size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Verification", href: "/admin/verification", icon: <ShieldCheck size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Payments", href: "/admin/payments", icon: <CreditCard size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Advertising", href: "/admin/ads", icon: <Megaphone size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
    { label: "Content (CMS)", href: "/admin/cms", icon: <LayoutDashboard size={20} style={{ color: ICON_BLUE }} strokeWidth={2.1} /> },
  ];

  return (
    <>
      <BizCard name="Admin Centre" planLabel="Administrator" verified href="/admin" avatarUrl={user.avatarUrl} statusLabel="Admin" />
      <WelcomeBanner
        firstName={user.name.split(" ")[0]}
        sub="Here's what's happening on the marketplace today."
        ctaLabel="Open Admin Panel"
        ctaHref="/admin"
        image="/demo/parts/battery-4.jpg"
      />
      <StatsRow stats={stats} />
      <QuickActions actions={actions} />

      <Section title="Latest Members" icon={<Users size={16} />} viewAllHref="/admin/users">
        {latestMembers.map((u) => (
          <Link key={u.id} href="/admin/users" className="flex items-center gap-3 px-3.5 py-3 transition active:bg-ink-50">
            {u.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={u.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <AvatarInitials name={u.name} />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-bold text-ink-900">{u.name}</p>
              <p className="text-[11.5px] capitalize text-ink-400">{u.role.replace("_", " ").toLowerCase()} · joined {timeAgo(u.createdAt)}</p>
            </div>
            <span className="shrink-0 text-[11px] text-ink-400">{timeAgo(u.createdAt)}</span>
          </Link>
        ))}
      </Section>

      <Section title="Store Health" icon={<Store size={16} />} viewAllHref="/admin">
        <div className="grid grid-cols-2 gap-2.5 p-3.5">
          <Link href="/admin/verification" className="rounded-xl bg-ink-50 p-3 transition active:scale-[0.98]">
            <p className="text-[11px] text-ink-500">Verification queue</p>
            <p className="text-xl font-extrabold text-ink-900">{pendingVerifications}</p>
          </Link>
          <Link href="/admin/audit" className="rounded-xl bg-ink-50 p-3 transition active:scale-[0.98]">
            <p className="text-[11px] text-ink-500">New listings this week</p>
            <p className="text-xl font-extrabold text-ink-900">{newListings}</p>
          </Link>
        </div>
      </Section>
    </>
  );
}
