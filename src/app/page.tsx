import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { favouriteProductIds } from "@/lib/favourites";
import { AdSlot } from "@/components/site/ad-slot";
import { ListingCard } from "@/components/site/listing-card";
import { VehicleSearchForm } from "@/components/site/vehicle-search";
import { AiFinderForm } from "@/components/site/ai-finder";
import { ButtonLink, Badge, Stars, VerifiedBadge } from "@/components/ui";
import { BusinessAvatar } from "@/components/site/business-avatar";
import { HeroShowcase, type HeroShowcaseItem } from "@/components/site/hero-showcase";
import {
  ArrowRight, BadgeCheck, Car, ChevronRight, Download,
  Gauge, MapPin, Package, SearchCheck, Smartphone, Truck, Users, Wrench,
} from "lucide-react";

// Fallback icons used only when a category has no DB icon.
// The DB value (Admin > Categories) always wins.
const CATEGORY_ICONS: Record<string, string> = {
  "engine-parts": "⚙️", "transmission-gearbox": "🔄", "suspension-steering": "🌀",
  "braking-system": "🛑", "electrical-components": "⚡", "body-parts": "🚗",
  "interior-parts": "🪑", "cooling-system": "🌡️", "fuel-system": "⛽",
  "exhaust-system": "💨", "clutch-components": "🔘", "wheels-rims-tyres": "🛞",
  batteries: "🔋", "lights-lighting": "💡", "air-conditioning": "❄️",
  "filters-lubricants": "🛢️", accessories: "✨", "tools-equipment": "🔧",
  "4x4-offroad": "⛰️", "motorcycle-parts": "🏍️", "truck-bus-parts": "🚚",
  "agricultural-plant-parts": "🚜",
};

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [categories, featuredProducts, recentProducts, shops, yards, mechanics, garages, provinces, brands, sections, user] =
    await Promise.all([
      prisma.category.findMany({
        where: { parentId: null, active: true },
        orderBy: { sortOrder: "asc" },
        include: {
          _count: { select: { products: { where: { status: "ACTIVE" } } } },
          children: { where: { active: true }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: { where: { status: "ACTIVE" } } } } } },
        },
      }),
      prisma.product.findMany({
        where: { status: "ACTIVE", homepageFeaturedUntil: { gt: new Date() } },
        orderBy: { createdAt: "desc" }, take: 8,
        include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true } }, yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } }, category: { select: { name: true } }, town: { select: { name: true } } },
      }),
      prisma.product.findMany({
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" }, take: 12,
        include: { images: { take: 1, orderBy: { sortOrder: "asc" } }, seller: { select: { businessName: true, slug: true, isVerified: true, ratingAvg: true } }, yard: { select: { name: true, slug: true, isVerified: true, ratingAvg: true } }, category: { select: { name: true } }, town: { select: { name: true } } },
      }),
      prisma.sellerProfile.findMany({
        where: { storeEnabled: true, isVerified: true },
        orderBy: { ratingAvg: "desc" }, take: 4,
        include: { town: { select: { name: true } }, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
      }),
      prisma.breakingYardProfile.findMany({
        orderBy: { ratingAvg: "desc" }, take: 3,
        include: { town: { select: { name: true } }, _count: { select: { donorVehicles: true, products: { where: { status: "ACTIVE" } } } } },
      }),
      prisma.mechanicProfile.findMany({
        orderBy: [{ featuredUntil: "desc" }, { ratingAvg: "desc" }], take: 4,
        include: { town: { select: { name: true } }, user: { select: { avatarUrl: true } } },
      }),
      prisma.garageProfile.findMany({
        orderBy: [{ featuredUntil: "desc" }, { ratingAvg: "desc" }], take: 4,
        include: { town: { select: { name: true } } },
      }),
      prisma.province.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: { where: { status: "ACTIVE" } } } } } }),
      prisma.vehicleMake.findMany({ where: { active: true, kind: "car" }, orderBy: { sortOrder: "asc" }, take: 14, include: { _count: { select: { products: { where: { status: "ACTIVE" } } } } } }),
      prisma.homeSection.findMany({ where: { enabled: true } }),
      getCurrentUser(),
    ]);

  const favIds = await favouriteProductIds(user?.id);
  const sectionEnabled = (key: string) => sections.some((s) => s.key === key);

  // Hero showcase carousel: featured listings first, then the latest arrivals (deduped by slug)
  const showcaseItems: HeroShowcaseItem[] = [];
  const seenSlugs = new Set<string>();
  const toShowcaseItem = (p: (typeof featuredProducts)[number], badge: HeroShowcaseItem["badge"]): HeroShowcaseItem => ({
    slug: p.slug,
    title: p.title,
    price: p.price,
    priceType: p.priceType,
    imageUrl: p.images[0]?.url || "",
    townName: p.town?.name ?? null,
    sellerName: p.seller?.businessName || p.yard?.name || null,
    verified: !!(p.seller?.isVerified || p.yard?.isVerified),
    badge,
  });
  for (const p of featuredProducts) {
    if (!seenSlugs.has(p.slug)) {
      seenSlugs.add(p.slug);
      showcaseItems.push(toShowcaseItem(p, "Featured"));
    }
  }
  for (const p of recentProducts) {
    if (!seenSlugs.has(p.slug)) {
      seenSlugs.add(p.slug);
      showcaseItems.push(toShowcaseItem(p, "Just listed"));
    }
  }

  const [activeListings, yardCount, mechCount, shopCount] = await Promise.all([
    prisma.product.count({ where: { status: "ACTIVE" } }),
    prisma.breakingYardProfile.count(),
    prisma.mechanicProfile.count(),
    prisma.sellerProfile.count(),
  ]);

  // Hero mosaic wall + floating bubbles are driven 100% by real listing
  // photos. The 9-tile grid cycles the pool so the wall always looks full;
  // with an empty DB the hero degrades gracefully to the dark brand
  // background (glows + grid) with no photos at all.
  const dbImages = [...new Set(showcaseItems.map((i) => i.imageUrl).filter(Boolean))];
  const heroCollage = dbImages.length > 0
    ? Array.from({ length: 9 }, (_, i) => dbImages[i % dbImages.length])
    : [];
  const bubbleSources = dbImages.length > 0
    ? Array.from({ length: 3 }, (_, i) => dbImages[(9 + i) % dbImages.length])
    : [];

  return (
    <div className="min-h-screen">
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden bg-ink-950">
        {/* Layered background: spare-parts collage wall + brand glows + subtle grid */}
        <div className="absolute inset-0" aria-hidden>
          <div
            className="absolute inset-y-0 right-0 w-full md:w-[62%]"
            style={{
              maskImage: "linear-gradient(to left, black 30%, transparent 96%)",
              WebkitMaskImage: "linear-gradient(to left, black 30%, transparent 96%)",
            }}
          >
            <div className="grid h-full grid-cols-3 grid-rows-3 gap-1 opacity-55">
              {heroCollage.map((src, i) => (
                <div key={`${i}-${src}`} className="overflow-hidden bg-ink-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="h-full w-full object-cover saturate-[0.85]" />
                </div>
              ))}
            </div>
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/50 to-ink-950/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-ink-950/40" />
          <div className="absolute -left-24 top-8 h-80 w-80 rounded-full bg-brand-600/20 blur-[110px]" />
          <div className="absolute right-1/4 top-24 h-96 w-96 rounded-full bg-[#d20f15]/15 blur-[130px]" />
          <div className="hero-grid absolute inset-0" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-8 sm:pt-10 lg:pt-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.72fr]">
            {/* ---- Left: copy + search + CTAs ---- */}
            <div>
              <div className="ap-fade-up inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pl-3.5 pr-4 text-xs font-medium text-ink-200 backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#d20f15] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#d20f15]" />
                </span>
                Live marketplace · All 10 provinces · Verified sellers
              </div>

              <h1 className="ap-fade-up ap-d1 mt-4 text-3xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-[3rem]">
                The right part, the right mechanic —{" "}
                <span className="relative inline-block">
                  <span className="text-gradient-brand">anywhere in Zambia.</span>
                  <svg className="absolute -bottom-2.5 left-0 h-3 w-full" viewBox="0 0 220 12" fill="none" preserveAspectRatio="none" aria-hidden>
                    <path d="M3 9C62 3.5 152 3.5 217 7.5" stroke="#f97316" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
                  </svg>
                </span>
              </h1>

              <p className="ap-fade-up ap-d2 mt-4 max-w-xl text-base leading-relaxed text-ink-300">
                Search thousands of listings from verified shops and breaking yards and compare prices side by side
                — or send one request and let suppliers across Zambia compete for your job.
              </p>

              <div className="ap-fade-up ap-d4 mt-6 flex flex-wrap items-center gap-3">
                <ButtonLink href="/request-a-part" size="lg">
                  <SearchCheck size={18} /> Request a Part
                </ButtonLink>
                <ButtonLink
                  href="/spare-parts"
                  variant="outline"
                  size="lg"
                  className="border-white/20 bg-white/10 text-white hover:bg-white/15"
                >
                  Browse {activeListings.toLocaleString()} listings <ArrowRight size={16} />
                </ButtonLink>
              </div>
            </div>

            {/* ---- Right: floating marketplace preview (lg+) ---- */}
            <div className="relative hidden h-[400px] lg:block">
              <div className="absolute right-10 top-0 h-52 w-52 rounded-full border border-white/10" aria-hidden />
              <div className="absolute right-20 top-5 h-40 w-40 rounded-full border border-dashed border-white/10" aria-hidden />
              <div className="absolute right-0 top-20 h-56 w-56 rounded-full bg-[#d20f15]/25 blur-[90px]" aria-hidden />

              {/* Floating spare-part bubbles (decorative) */}
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {[
                  { src: bubbleSources[0], pos: "left-2 top-8", size: "h-14 w-14", tilt: "-rotate-6", anim: "ap-float", delay: "0.5s" },
                  { src: bubbleSources[1], pos: "left-40 top-44", size: "h-12 w-12", tilt: "rotate-3", anim: "ap-float-slow", delay: "0.65s" },
                  { src: bubbleSources[2], pos: "right-6 bottom-8", size: "h-16 w-16", tilt: "rotate-6", anim: "ap-float", delay: "0.8s" },
                ].map((b, i) => (
                  <div
                    key={i}
                    className={`ap-fade-up absolute ${b.pos} ${b.size} ${b.tilt}`}
                    style={{ animationDelay: b.delay }}
                  >
                    <div className={`${b.anim} h-full w-full overflow-hidden rounded-full border-[3px] border-white/70 bg-white shadow-lift`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.src} alt="" className="h-full w-full object-cover" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Live listing carousel (featured + latest) */}
              <HeroShowcase items={showcaseItems} />

              {/* RFQ network toast */}
              <div className="ap-fade-up ap-d3 absolute bottom-0 left-0 w-72 -rotate-2">
                <div className="ap-float-slow rounded-2xl border border-white/15 bg-white/10 p-4 shadow-lift backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                      <SearchCheck size={20} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">Parts-finder network</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-300">
                        1 request → competing quotes from verified suppliers
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5 text-xs text-ink-300">
                    <BadgeCheck size={14} className="shrink-0 text-brand-400" />
                    Quotes typically arrive within hours
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ---- Stats strip ---- */}
          <dl className="ap-fade-up ap-d4 mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/10 pb-6 pt-5 sm:grid-cols-4">
            {[
              { label: "Active listings", value: activeListings.toLocaleString(), icon: Package },
              { label: "Breaking yards", value: yardCount.toLocaleString(), icon: Truck },
              { label: "Mechanics & shops", value: (mechCount + shopCount).toLocaleString(), icon: Wrench },
              { label: "Provinces covered", value: provinces.length.toLocaleString(), icon: MapPin },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-brand-400">
                  <s.icon size={18} />
                </span>
                <div>
                  <dd className="text-xl font-bold leading-none text-white">{s.value}</dd>
                  <dt className="mt-1.5 text-xs text-ink-400">{s.label}</dt>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4">
        {/* ============ QUICK ACTIONS (app-style, mobile only) ============ */}
        <nav className="mt-4 grid grid-cols-4 gap-2 lg:hidden" aria-label="Quick actions">
          {[
            { href: "/request-a-part", label: "Request Part", icon: SearchCheck, hot: true },
            { href: "/spare-parts", label: "Spare Parts", icon: Package },
            { href: "/mechanics", label: "Mechanics", icon: Wrench },
            { href: "/breaking-yards", label: "Yards", icon: Truck },
          ].map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className={`relative flex flex-col items-center gap-1.5 rounded-2xl border bg-white p-3 text-center transition active:scale-95 ${
                a.hot ? "border-brand-200 bg-brand-50/60" : "border-ink-200"
              }`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.hot ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700"}`}>
                <a.icon size={20} strokeWidth={2} />
              </span>
              <span className="text-[11px] font-semibold leading-tight text-ink-700">{a.label}</span>
            </Link>
          ))}
        </nav>

        {/* ============ SEARCH BY VEHICLE ============ */}
        {sectionEnabled("vehicle_search") && (
          <section className="mt-6 lg:mt-8">
            <div className="card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Car size={20} className="text-brand-600" />
                <h2 className="text-lg font-semibold">Search by your vehicle</h2>
                <span className="hidden text-xs text-ink-400 sm:inline">- parts guaranteed to match make, model &amp; year</span>
              </div>
              <VehicleSearchForm />
              <div className="mt-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-3">
                <p className="mb-2 text-xs font-medium text-brand-800">Smart part finder — describe what you need in plain words</p>
                <AiFinderForm compact />
              </div>
            </div>
          </section>
        )}

        <AdSlot placement="HOME_TOP" className="mt-6" heightClass="h-[96px]" />

        {/* ============ CATEGORIES ============ */}
        {sectionEnabled("categories") && (
          <section className="mt-10">
            <SectionHeader title="Popular spare-parts categories" href="/spare-parts" subtitle="Browse thousands of parts by category" />
            {/* App-style scroll strip on phones, grid from sm up */}
            <div className="no-scrollbar snap-strip -mx-4 mt-4 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/spare-parts?category=${c.slug}`}
                  className="card-hover flex w-[108px] shrink-0 snap-start flex-col items-center gap-2 p-3.5 text-center sm:w-auto"
                >
                  <span className="text-3xl" aria-hidden>{c.icon || CATEGORY_ICONS[c.slug] || "🔧"}</span>
                  <span className="text-xs font-semibold leading-tight text-ink-800 sm:text-sm">{c.name}</span>
                  <span className="text-[11px] text-ink-400 sm:text-xs">{(c._count.products + c.children.reduce((n, ch) => n + ch._count.products, 0)).toLocaleString()} listings</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ============ FEATURED ============ */}
        {sectionEnabled("featured") && featuredProducts.length > 0 && (
          <section className="mt-12">
            <SectionHeader title="Featured spare parts" href="/spare-parts?sort=popular" subtitle="Premium placements from verified sellers" />
            {/* App-style swipe carousel on phones, grid from sm up */}
            <div className="no-scrollbar snap-strip -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
              {featuredProducts.map((p) => (
                <div key={p.id} className="w-[46%] max-w-[230px] shrink-0 snap-start sm:max-w-none sm:w-auto">
                  <ListingCard product={p} favouriteIds={favIds} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============ RECENT ============ */}
        {sectionEnabled("recent") && (
          <section className="mt-12">
            <SectionHeader title="Recently added spare parts" href="/spare-parts" subtitle="Fresh listings from across Zambia" />
            {/* App-style swipe carousel on phones, grid from sm up */}
            <div className="no-scrollbar snap-strip -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
              {recentProducts.map((p) => (
                <div key={p.id} className="w-[46%] max-w-[230px] shrink-0 snap-start sm:max-w-none sm:w-auto">
                  <ListingCard product={p} favouriteIds={favIds} />
                </div>
              ))}
            </div>
            <div className="mt-4 text-center">
              <ButtonLink href="/spare-parts" variant="outline">
                View all spare parts <ArrowRight size={15} />
              </ButtonLink>
            </div>
          </section>
        )}

        {/* ============ REQUEST A PART + FLEET ============ */}
        <section className="mt-12 grid gap-4 lg:grid-cols-2">
          {sectionEnabled("request_part") && (
            <div className="relative overflow-hidden rounded-2xl bg-ink-900 p-6 text-white sm:p-8">
              <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-brand-600/20 blur-2xl" aria-hidden />
              <Badge tone="dark" className="bg-brand-600">Parts-finder network</Badge>
              <h2 className="mt-3 text-2xl font-bold">Can&apos;t find the part? Send one request.</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">
                Describe the part and your vehicle once. We distribute your request to relevant suppliers and breaking
                yards across Zambia — you receive several quotations to compare.
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-ink-300">
                <li className="flex gap-2"><BadgeCheck size={16} className="text-brand-400" /> Reach hundreds of suppliers with one submission</li>
                <li className="flex gap-2"><BadgeCheck size={16} className="text-brand-400" /> Compare price, condition, location &amp; lead time</li>
                <li className="flex gap-2"><BadgeCheck size={16} className="text-brand-400" /> Urgent requests get prioritised</li>
              </ul>
              <ButtonLink href="/request-a-part" size="lg" className="mt-5">
                Submit a request <ArrowRight size={16} />
              </ButtonLink>
            </div>
          )}
          {sectionEnabled("fleet") && (
            <div className="card flex flex-col p-6 sm:p-8">
              <Badge tone="brand">Fleet maintenance marketplace</Badge>
              <h2 className="mt-3 text-2xl font-bold text-ink-900">Bulk parts &amp; servicing for fleets</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">
                For transport, mining, construction, logistics and delivery companies: request quotations for bulk spare
                parts, maintenance and repairs from competing suppliers in one place.
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-ink-600">
                <li className="flex gap-2"><Gauge size={16} className="text-brand-600" /> Company accounts with fleet profiles</li>
                <li className="flex gap-2"><Truck size={16} className="text-brand-600" /> Bulk quotation requests with standing supply</li>
                <li className="flex gap-2"><Users size={16} className="text-brand-600" /> Supplier competition cuts parts costs</li>
              </ul>
              <div className="mt-auto flex gap-3 pt-5">
                <ButtonLink href="/fleet">Fleet marketplace</ButtonLink>
                <ButtonLink href="/register?role=FLEET" variant="outline">Register your fleet</ButtonLink>
              </div>
            </div>
          )}
        </section>

        <AdSlot placement="HOME_MID" className="mt-10" heightClass="h-[110px]" />

        {/* ============ SHOPS / YARDS / MECHANICS / GARAGES ============ */}
        {sectionEnabled("shops") && (
          <section className="mt-12">
            <SectionHeader title="Verified automotive shops" href="/directory" subtitle="Trusted spare-parts businesses with storefronts" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {shops.map((s) => (
                <Link key={s.id} href={`/store/${s.slug}`} className="card-hover p-4">
                  <div className="flex items-center gap-3">
                    <BusinessAvatar name={s.businessName} logoUrl={s.logoUrl} className="h-11 w-11 text-lg rounded-lg bg-ink-900 text-brand-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink-900">{s.businessName}</p>
                      <p className="text-xs text-ink-500">{s.town?.name} · {s._count.products} listings</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Stars rating={s.ratingAvg} count={s.ratingCount} />
                    {s.isVerified && <VerifiedBadge />}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {sectionEnabled("yards") && (
          <section className="mt-12">
            <SectionHeader title="Breaking yards" href="/breaking-yards" subtitle="Used parts from vehicles being dismantled - every component tracked" />
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {yards.map((y) => (
                <Link key={y.id} href={`/breaking-yards/${y.slug}`} className="card-hover overflow-hidden">
                  <div className="relative h-28 bg-ink-800">
                    {y.coverUrl || y.logoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={(y.coverUrl || y.logoUrl) as string} alt={y.name} className="h-full w-full object-cover opacity-80" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-800 to-ink-950 text-xl font-bold text-ink-400" aria-hidden>
                        {y.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="absolute bottom-2 left-3 rounded-md bg-ink-900/80 px-2 py-1 text-xs font-medium text-white">
                      {y._count.donorVehicles} donor vehicles
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate font-semibold text-ink-900">{y.name}</h3>
                      {y.isVerified && <VerifiedBadge label="Verified yard" />}
                    </div>
                    <p className="mt-1 text-xs text-ink-500">{y.town?.name} · {y._count.products} parts listed</p>
                    <div className="mt-2"><Stars rating={y.ratingAvg} count={y.ratingCount} /></div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {sectionEnabled("mechanics") && (
          <section className="mt-12">
            <SectionHeader title="Find a mechanic" href="/mechanics" subtitle="Book trusted mechanics - including mobile mechanics that come to you" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {mechanics.map((m) => (
                <Link key={m.id} href={`/mechanics/${m.slug}`} className="card-hover p-4">
                  <div className="flex items-center justify-between">
                    <BusinessAvatar name={m.displayName} logoUrl={m.user?.avatarUrl} className="h-11 w-11 text-lg rounded-full bg-brand-50 text-brand-700" />
                    {m.mobileService && <Badge tone="blue">Mobile</Badge>}
                  </div>
                  <h3 className="mt-3 truncate text-sm font-semibold text-ink-900">{m.displayName}</h3>
                  <p className="mt-0.5 text-xs text-ink-500">{m.town?.name} · {m.yearsExperience}y experience</p>
                  <div className="mt-2"><Stars rating={m.ratingAvg} count={m.ratingCount} /></div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {sectionEnabled("garages") && (
          <section className="mt-12">
            <SectionHeader title="Popular garages" href="/garages" subtitle="Workshops for servicing, repairs, panel beating and more" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {garages.map((g) => (
                <Link key={g.id} href={`/garages/${g.slug}`} className="card-hover p-4">
                  <div className="flex items-center gap-3">
                    <BusinessAvatar name={g.name} logoUrl={g.logoUrl} className="h-11 w-11 text-lg rounded-lg bg-ink-100 text-ink-600" />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-ink-900">{g.name}</h3>
                      <p className="text-xs text-ink-500">{g.town?.name}{g.staffCount ? ` · ${g.staffCount} staff` : ""}</p>
                    </div>
                  </div>
                  <div className="mt-3"><Stars rating={g.ratingAvg} count={g.ratingCount} /></div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ============ PROVINCES ============ */}
        {sectionEnabled("provinces") && (
          <section className="mt-12">
            <SectionHeader title="Browse by province" subtitle="Spare parts, breaking yards and mechanics near you" />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {provinces.map((p) => (
                <Link
                  key={p.id}
                  href={`/spare-parts?province=${encodeURIComponent(p.name)}`}
                  className="card-hover flex items-center justify-between p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{p.name.replace(" Province", "")}</p>
                    <p className="text-xs text-ink-400">{p._count.products.toLocaleString()} listings</p>
                  </div>
                  <MapPin size={16} className="text-ink-300" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ============ BRANDS ============ */}
        {sectionEnabled("brands") && (
          <section className="mt-12">
            <SectionHeader title="Popular automotive brands" subtitle="Parts for the vehicles Zambians drive" />
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-7">
              {brands.map((b) => (
                <Link key={b.id} href={`/spare-parts/${b.slug}`} className="card-hover flex flex-col items-center gap-1 p-3.5">
                  <span className="text-sm font-bold text-ink-800">{b.name}</span>
                  <span className="text-xs text-ink-400">{b._count.products} parts</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <AdSlot placement="HOME_BOTTOM" className="mt-12" heightClass="h-[96px]" />

        {/* ============ HOW IT WORKS ============ */}
        {sectionEnabled("how_it_works") && (
          <section className="mt-12">
            <SectionHeader title="How Autoparts.co.zm works" />
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {[
                { n: "1", title: "Search or request", body: "Search thousands of listings by part number, OEM number or vehicle - or submit a Request a Part for hard-to-find components.", icon: SearchCheck },
                { n: "2", title: "Compare and contact", body: "Compare sellers by price, condition, location and rating. Message sellers on-platform and negotiate with confidence.", icon: Users },
                { n: "3", title: "Collect, deliver or book", body: "Arrange collection, delivery by courier, or book a mechanic/garage to fit the part and keep your vehicle on the road.", icon: Wrench },
              ].map((s) => (
                <div key={s.n} className="card p-5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{s.n}</span>
                    <s.icon size={20} className="text-brand-600" />
                  </div>
                  <h3 className="mt-3 font-semibold text-ink-900">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-500">{s.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============ CTA: SELLER / MECHANIC / PWA ============ */}
        <section className="mt-12 grid gap-4 lg:grid-cols-3">
          {sectionEnabled("become_seller") && (
            <div className="card p-6">
              <Package size={22} className="text-brand-600" />
              <h3 className="mt-2 text-lg font-semibold">Become a seller</h3>
              <p className="mt-1 text-sm text-ink-500">
                Start free with 3 listings. Grow into Starter (K150), Business (K350) or Premium Dealer (K750) as your
                stock and orders grow.
              </p>
              <ButtonLink href="/register?role=SELLER" className="mt-4">Sell on Autoparts</ButtonLink>
            </div>
          )}
          {sectionEnabled("become_mechanic") && (
            <div className="card p-6">
              <Wrench size={22} className="text-brand-600" />
              <h3 className="mt-2 text-lg font-semibold">Become a mechanic</h3>
              <p className="mt-1 text-sm text-ink-500">
                Free professional profile, bookings calendar and leads. Professional plans from K100/month with featured
                placement.
              </p>
              <ButtonLink href="/register?role=MECHANIC" className="mt-4">Join as a mechanic</ButtonLink>
            </div>
          )}
          <div className="card p-6">
            <Smartphone size={22} className="text-brand-600" />
            <h3 className="mt-2 text-lg font-semibold">Install the app</h3>
            <p className="mt-1 text-sm text-ink-500">
              Autoparts.co.zm is a mobile-first PWA - install it to your home screen for a fast, app-like experience
              without downloading anything.
            </p>
            <ButtonLink href="/p/faqs#pwa" variant="outline" className="mt-4">
              <Download size={15} /> How to install
            </ButtonLink>
          </div>
        </section>

        <div className="h-16" />
      </div>
    </div>
  );
}

function SectionHeader({ title, subtitle, href }: { title: string; subtitle?: string; href?: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-ink-900 sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800">
          View all <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}
