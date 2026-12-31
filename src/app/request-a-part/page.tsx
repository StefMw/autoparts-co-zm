import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { RequestPartForm } from "./request-form";
import { BadgeCheck, Clock, ShieldCheck, Users } from "lucide-react";
import { Card } from "@/components/ui";

export const metadata: Metadata = {
  title: "Request a Part - one request, many quotations",
  description: "Can't find a spare part in Zambia? Submit one request and receive quotations from relevant suppliers and breaking yards across the country. Free for buyers.",
  alternates: { canonical: "/request-a-part" },
};

export default async function RequestAPartPage({ searchParams }: { searchParams: Promise<{ part?: string; yard?: string; make?: string; model?: string }> }) {
  const sp = await searchParams;
  // Prefill context arrives from listing pages (?part=) and yard pages (?yard=).
  let prefillYardName: string | undefined;
  if (sp.yard) {
    const y = await prisma.breakingYardProfile.findUnique({ where: { id: sp.yard }, select: { name: true } });
    prefillYardName = y?.name;
  }
  const [user, categories, makes, towns, openRequests] = await Promise.all([
    getCurrentUser(),
    prisma.category.findMany({ where: { parentId: null, active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.vehicleMake.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true, name: true,
        models: {
          where: { active: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, engines: { select: { id: true, size: true, fuel: true, code: true } } },
        },
      },
    }),
    prisma.town.findMany({ where: { isMajor: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.partsRequest.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { ref: true, title: true, createdAt: true, town: { select: { name: true } }, quotedCount: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <h1 className="text-2xl font-bold text-ink-900 sm:text-3xl">Request a Part</h1>
          <p className="mt-2 max-w-2xl text-ink-500">
            Hard-to-find parts are exactly what this network is for. Describe what you need once - we distribute it to
            relevant spare-parts shops and breaking yards across Zambia, and you compare their quotations in one place.
          </p>

          <Card className="mt-6 p-5 sm:p-7">
            <RequestPartForm
              categories={categories}
              makes={makes.map((m) => ({
                id: m.id,
                name: m.name,
                models: m.models.map((md) => ({
                  id: md.id,
                  name: md.name,
                  engines: md.engines.map((e) => ({
                    id: e.id,
                    name: [e.size, e.fuel?.toLowerCase(), e.code].filter(Boolean).join(" "),
                  })),
                })),
              }))}
              towns={towns}
              isLoggedIn={!!user}
              prefillPart={sp.part}
              prefillYardName={prefillYardName}
              prefillMakeName={sp.make}
              prefillModelName={sp.model}
            />
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink-900">Why request here?</h2>
            <ul className="mt-3 space-y-3 text-sm text-ink-600">
              <li className="flex gap-2.5"><BadgeCheck size={17} className="mt-0.5 shrink-0 text-brand-600" /> One submission reaches hundreds of verified suppliers and yards</li>
              <li className="flex gap-2.5"><Clock size={17} className="mt-0.5 shrink-0 text-brand-600" /> Urgent requests (vehicle off the road) are prioritised</li>
              <li className="flex gap-2.5"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-brand-600" /> Suppliers spend lead credits to respond, keeping quotes serious</li>
              <li className="flex gap-2.5"><Users size={17} className="mt-0.5 shrink-0 text-brand-600" /> Compare price, condition, location and lead time side by side</li>
            </ul>
          </Card>

          {openRequests.length > 0 && (
            <Card className="p-5">
              <h2 className="text-base font-semibold text-ink-900">Live requests right now</h2>
              <ul className="mt-3 space-y-3">
                {openRequests.map((r) => (
                  <li key={r.ref} className="border-b border-ink-100 pb-3 last:border-0 last:pb-0">
                    <p className="text-sm font-medium leading-snug text-ink-800">{r.title}</p>
                    <p className="mt-0.5 text-xs text-ink-400">{r.town?.name || "Zambia"} · {r.quotedCount} quotation{r.quotedCount === 1 ? "" : "s"} · {r.createdAt.toDateString()}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
