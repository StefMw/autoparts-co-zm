import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { ButtonLink, Card, Badge } from "@/components/ui";
import { Check, Minus, Store, Wrench, Building2, Megaphone } from "lucide-react";

export const metadata: Metadata = {
  title: "Pricing - plans for sellers, mechanics, garages & advertisers",
  description: "Simple pricing in Kwacha. Start free, grow with Starter (K150), Business (K350) or Premium Dealer (K750). Mechanic and garage plans from K100/month. Advertising from K150/week.",
  alternates: { canonical: "/pricing" },
};

const AUDIENCES = [
  {
    key: "SELLER" as const,
    title: "Spare-parts sellers",
    subtitle: "Shops, dealers, importers and individuals",
    icon: Store,
  },
  {
    key: "MECHANIC" as const,
    title: "Mechanics",
    subtitle: "Independent and mobile mechanics",
    icon: Wrench,
  },
  {
    key: "GARAGE" as const,
    title: "Garages & workshops",
    subtitle: "Workshops with services and booking calendars",
    icon: Building2,
  },
];

export default async function PricingPage() {
  const [plans, promos, leadPackages, adPlacements] = await Promise.all([
    prisma.subscriptionPlan.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.promotionProduct.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.leadPackage.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.adPlacement.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-bold text-ink-900 sm:text-4xl">Plans that grow with your business</h1>
        <p className="mt-3 text-ink-500">
          Start free - upgrade when the leads justify it. Every price below is managed from the platform admin panel and
          always shown live at checkout. Yearly billing saves money on every paid plan.
        </p>
      </div>

      {AUDIENCES.map((aud) => {
        const audiencePlans = plans.filter((p) => p.audience === aud.key);
        if (!audiencePlans.length) return null;
        return (
          <section key={aud.key} className="mt-12">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><aud.icon size={20} /></span>
              <div>
                <h2 className="text-xl font-bold text-ink-900">{aud.title}</h2>
                <p className="text-sm text-ink-500">{aud.subtitle}</p>
              </div>
            </div>
            <div className={`mt-5 grid gap-4 ${audiencePlans.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : audiencePlans.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {audiencePlans.map((p) => {
                const features: string[] = safeArr(p.features);
                const highlight = p.badgeColor === "brand";
                return (
                  <Card key={p.id} className={`flex flex-col p-6 ${highlight ? "ring-2 ring-brand-600" : ""}`}>
                    {p.description && <Badge tone={highlight ? "brand" : "gray"} className="mb-3 self-start">{p.description}</Badge>}
                    <h3 className="text-lg font-bold text-ink-900">{p.name}</h3>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-ink-900">K{fmt(p.priceMonthly)}</span>
                      <span className="text-sm text-ink-400">/month</span>
                    </div>
                    {p.priceYearly && (
                      <p className="mt-1 text-xs text-ink-500">
                        or K{fmt(p.priceYearly)}/year{p.yearlyDiscountPct ? ` (save ${fmt(p.yearlyDiscountPct)}%)` : ""}
                      </p>
                    )}
                    <ul className="mt-4 space-y-2 text-sm text-ink-600">
                      {features.map((f) => (
                        <li key={f} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-green-600" /> {f}</li>
                      ))}
                    </ul>
                    <div className="mt-auto pt-5">
                      <ButtonLink
                        href={`/register?role=${aud.key === "SELLER" ? "SELLER" : aud.key}`}
                        variant={highlight ? "primary" : "outline"}
                        className="w-full"
                      >
                        {p.priceMonthly === 0 ? "Start free" : `Choose ${p.name}`}
                      </ButtonLink>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Promotions */}
      <section className="mt-14">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Megaphone size={20} /></span>
          <div>
            <h2 className="text-xl font-bold text-ink-900">Listing promotions</h2>
            <p className="text-sm text-ink-500">Buy extra visibility for individual listings - available inside your dashboard.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {promos.map((pr) => (
            <Card key={pr.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-semibold text-ink-900">{pr.name}</p>
                <p className="text-xs text-ink-500">{pr.description}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-brand-700">K{fmt(pr.price)}</p>
                <p className="text-xs text-ink-400">{pr.durationDays} days</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Lead credits */}
      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink-900">Lead credit packs</h2>
        <p className="mt-1 text-sm text-ink-500">
          Responding to parts requests uses lead credits (1 credit = 1 quotation beyond your plan&apos;s free monthly
          quota). Plans include monthly credits; top up any time.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {leadPackages.map((lp) => (
            <Card key={lp.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-semibold text-ink-900">{lp.credits} credits</p>
                <p className="text-xs text-ink-500">{fmt(lp.price / lp.credits)} per credit</p>
              </div>
              <p className="font-bold text-brand-700">K{fmt(lp.price)}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Advertising */}
      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink-900">Advertising placements</h2>
        <p className="mt-1 text-sm text-ink-500">For tyre brands, battery suppliers, lubricant brands, insurers, dealers and training providers. Campaigns are reviewed before going live and always labelled as sponsored.</p>
        <div className="mt-5 overflow-x-auto card">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400">
                <th className="p-3 font-medium">Placement</th>
                <th className="p-3 font-medium">Size</th>
                <th className="p-3 font-medium">Price / week</th>
              </tr>
            </thead>
            <tbody>
              {adPlacements.map((a) => (
                <tr key={a.id} className="border-b border-ink-100 last:border-0">
                  <td className="p-3 font-medium text-ink-800">{a.name}</td>
                  <td className="p-3 text-ink-500">{a.widthHint || "-"}</td>
                  <td className="p-3 font-semibold text-brand-700">K{fmt(a.priceWeekly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href="/register?role=BUYER">Create an advertiser account</ButtonLink>
          <ButtonLink href="/p/advertising-terms" variant="outline">Advertising terms</ButtonLink>
        </div>
      </section>

      <section className="mt-12 rounded-2xl bg-ink-900 p-6 text-white sm:p-8">
        <h2 className="text-xl font-bold">A note on our pricing philosophy</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-300">
          These are introductory prices for the Zambian market - reviewed regularly as the marketplace grows. Free
          sellers keep a genuine entry-level experience (3 listings, standard visibility) so the marketplace stays open
          to everyone; paid plans buy capacity, exposure and tools. All prices are in Zambian Kwacha (ZMW).
        </p>
      </section>
    </div>
  );
}

function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function safeArr(json: string | null): string[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
