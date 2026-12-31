import Link from "next/link";
import Image from "next/image";

const COLS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Marketplace",
    links: [
      { href: "/spare-parts", label: "Spare Parts" },
      { href: "/breaking-yards", label: "Breaking Yards" },
      { href: "/mechanics", label: "Find a Mechanic" },
      { href: "/garages", label: "Garages" },
      { href: "/request-a-part", label: "Request a Part" },
      { href: "/fleet", label: "Fleet Maintenance" },
      { href: "/directory", label: "Business Directory" },
    ],
  },
  {
    title: "Sell & Grow",
    links: [
      { href: "/pricing", label: "Pricing & Plans" },
      { href: "/pricing#advertising", label: "Advertise" },
      { href: "/pricing#verification", label: "Get Verified" },
      { href: "/dashboard/listings/new", label: "Post an Ad" },
      { href: "/register?role=MECHANIC", label: "Join as Mechanic" },
      { href: "/register?role=BREAKING_YARD", label: "Join as Breaking Yard" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/blog", label: "Guides & Articles" },
      { href: "/p/faqs", label: "FAQs" },
      { href: "/p/buyer-guidelines", label: "Buyer Guidelines" },
      { href: "/p/seller-agreement", label: "Seller Agreement" },
      { href: "/p/mechanic-terms", label: "Mechanic Terms" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/p/about", label: "About Us" },
      { href: "/p/contact", label: "Contact" },
      { href: "/p/terms", label: "Terms & Conditions" },
      { href: "/p/privacy", label: "Privacy Policy" },
      { href: "/p/refund-policy", label: "Refund Policy" },
      { href: "/p/fraud-prevention", label: "Fraud Prevention" },
    ],
  },
];

export function Footer() {
  // Requirement: no footer contents on phones - mobile users get the native-app
  // chrome (header + bottom tab bar) instead. Footer renders on lg+ screens only.
  return (
    <footer className="site-footer hidden border-t border-ink-800 bg-ink-900 text-ink-300 lg:block">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <div className="flex items-center">
              <Image
                src="/logo-white.png?v=5"
                alt="Autoparts.co.zm - Zambia's Automotive Marketplace"
                width={944}
                height={168}
                className="h-9 w-auto"
              />
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-400">
              Zambia&apos;s central automotive marketplace. Spare parts from shops and breaking yards, trusted mechanics
              and garages, and a parts-request network covering all 10 provinces.
            </p>
            <p className="mt-4 text-xs text-ink-500">Currency: Zambian Kwacha (ZMW) · Timezone: Africa/Lusaka</p>
            <div className="mt-4 flex gap-2">
              <Link href="/pricing" className="btn-primary btn-sm">Start Selling</Link>
              <Link href="/request-a-part" className="btn-sm inline-flex items-center rounded-md border border-ink-700 px-2.5 py-1.5 text-xs font-semibold text-ink-200 hover:bg-ink-800">Request a Part</Link>
            </div>
          </div>
          {COLS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-white">{col.title}</h3>
              <ul className="mt-3 space-y-2">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="text-sm text-ink-400 hover:text-white">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ink-800 pt-6 text-xs text-ink-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Autoparts.co.zm - All rights reserved. A marketplace, not a party to your transactions.</p>
          <p>Made for Zambia · Lusaka · Copperbelt · Livingstone · Solwezi · and everywhere between</p>
        </div>
      </div>
    </footer>
  );
}
