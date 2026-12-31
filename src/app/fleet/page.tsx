import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { ButtonLink, Card, Badge, Stars } from "@/components/ui";
import { Truck, Gauge, Users, FileText, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Fleet Maintenance Marketplace - bulk parts & servicing",
  description: "For transport, mining, construction, logistics and delivery companies in Zambia: request bulk quotations for spare parts, servicing and repairs from competing suppliers in one place.",
  alternates: { canonical: "/fleet" },
};

const INDUSTRIES = [
  { name: "Transport & haulage", icon: "🚛" },
  { name: "Mining & quarrying", icon: "⛏️" },
  { name: "Construction", icon: "🏗️" },
  { name: "Bus & passenger transport", icon: "🚌" },
  { name: "Logistics & delivery", icon: "📦" },
  { name: "Government & NGOs", icon: "🏛️" },
  { name: "Agriculture & plant hire", icon: "🚜" },
  { name: "Car rental", icon: "🔑" },
];

export default async function FleetPage() {
  const [fleetCount, sellerCount, yardCount, recentFleetRequests] = await Promise.all([
    prisma.fleetProfile.count(),
    prisma.sellerProfile.count(),
    prisma.breakingYardProfile.count(),
    prisma.partsRequest.findMany({
      where: { type: "FLEET" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { ref: true, title: true, createdAt: true, quotedCount: true, town: { select: { name: true } } },
    }),
  ]);

  return (
    <div>
      <section className="bg-ink-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:py-20">
          <Badge tone="dark" className="bg-brand-600">Fleet maintenance marketplace</Badge>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
            Cut fleet parts costs with supplier competition.
          </h1>
          <p className="mt-3 max-w-2xl text-ink-300">
            Companies that put maintenance sourcing out to tender typically cut parts costs 10-20%. Autoparts.co.zm
            gives your procurement team one place to request quotations for bulk spare parts, servicing and repairs -
            and receive competing offers from vetted suppliers across all ten provinces.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href="/request-a-part" size="lg" className="!bg-brand-600 !text-white">
              Post a fleet request <ArrowRight size={16} />
            </ButtonLink>
            <ButtonLink href="/register?role=FLEET" variant="outline" size="lg" className="border-white/25 bg-white/10 text-white hover:bg-white/20">
              Register a company account
            </ButtonLink>
          </div>
          <dl className="mt-10 grid max-w-2xl grid-cols-3 gap-4">
            {[
              { label: "Fleet companies onboard", value: fleetCount.toLocaleString(), icon: Truck },
              { label: "Suppliers reachable", value: (sellerCount + yardCount).toLocaleString(), icon: Users },
              { label: "Avg. quotes per request", value: "3-5", icon: FileText },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <s.icon size={18} className="text-brand-400" />
                <dt className="mt-1.5 text-xs text-ink-400">{s.label}</dt>
                <dd className="text-xl font-bold">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { n: "1", title: "Post one request", body: "Describe the vehicles, parts or servicing needed and your timeline. Standing supply arrangements welcome.", icon: FileText },
            { n: "2", title: "Suppliers quote", body: "Relevant parts shops, dealers and breaking yards receive your request and respond with competitive quotations.", icon: Gauge },
            { n: "3", title: "Compare & award", body: "Compare offers by price, lead time, location and supplier rating. Award the business where it makes sense.", icon: Users },
          ].map((s) => (
            <Card key={s.n} className="p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{s.n}</span>
                <s.icon size={20} className="text-brand-600" />
              </div>
              <h3 className="mt-3 font-semibold text-ink-900">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-500">{s.body}</p>
            </Card>
          ))}
        </div>

        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-900 sm:text-2xl">Built for every fleet type</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {INDUSTRIES.map((i) => (
              <div key={i.name} className="card-hover flex items-center gap-2.5 p-4">
                <span className="text-2xl">{i.icon}</span>
                <span className="text-sm font-medium text-ink-800">{i.name}</span>
              </div>
            ))}
          </div>
        </section>

        {recentFleetRequests.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-bold text-ink-900 sm:text-2xl">Recent fleet requests</h2>
            <div className="mt-4 grid gap-3">
              {recentFleetRequests.map((r) => (
                <div key={r.ref} className="card flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium text-ink-900">{r.title}</p>
                    <p className="text-xs text-ink-400">{r.town?.name || "Zambia"} · {r.createdAt.toDateString()} · {r.quotedCount} quotations</p>
                  </div>
                  <Badge tone="brand">{r.ref}</Badge>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-12 card p-6 sm:p-8">
          <h2 className="text-xl font-bold text-ink-900">For suppliers: win fleet contracts</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-500">
            Fleet requests are high-volume, repeat business. Registered sellers and breaking yards see fleet requests in
            their dashboard lead feed - responding uses lead credits (included with Business and Premium plans), keeping
            the channel free of noise. Verified businesses are prioritised in fleet buyer shortlists.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href="/register?role=SELLER">Register as a supplier</ButtonLink>
            <ButtonLink href="/pricing" variant="outline">See supplier plans</ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}
