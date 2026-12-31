import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { Card, Badge, Stars, EmptyState } from "@/components/ui";
import { formatKwacha } from "@/lib/money";
import { Car, MapPin, Phone } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const donor = await prisma.donorVehicle.findUnique({
    where: { id },
    include: { make: { select: { name: true } }, model: { select: { name: true } }, yard: { select: { name: true } } },
  });
  if (!donor) return { title: "Donor vehicle not found" };
  const title = `${donor.make.name} ${donor.model.name}${donor.year ? ` ${donor.year}` : ""} donor vehicle - parts available`;
  return {
    title,
    description: `Used parts available from a ${donor.make.name} ${donor.model.name}${donor.year ? ` (${donor.year})` : ""} at ${donor.yard.name}. Browse every available component and enquire online.`,
    alternates: { canonical: `/donor/${donor.id}` },
  };
}

export default async function DonorVehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const donor = await prisma.donorVehicle.findUnique({
    where: { id },
    include: {
      yard: { select: { id: true, name: true, slug: true, isVerified: true, phone: true, ratingAvg: true, ratingCount: true, town: { select: { name: true } } } },
      make: { select: { name: true } },
      model: { select: { name: true } },
      parts: { orderBy: [{ status: "asc" }, { name: "asc" }] },
    },
  });
  if (!donor) notFound();

  const images: string[] = (() => {
    try {
      return donor.images ? (JSON.parse(donor.images) as string[]) : [];
    } catch {
      return [];
    }
  })();
  const available = donor.parts.filter((p) => p.status === "AVAILABLE");
  const soldCount = donor.parts.filter((p) => p.status === "SOLD").length;

  return (
    <div className="space-y-5">
      <nav className="text-xs text-ink-400" aria-label="Breadcrumb">
        <Link href="/breaking-yards" className="hover:text-ink-600">Breaking yards</Link>
        {" / "}
        <Link href={`/breaking-yards/${donor.yard.slug}`} className="hover:text-ink-600">{donor.yard.name}</Link>
        {" / "}
        <span className="text-ink-600">{donor.make.name} {donor.model.name}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">
            {donor.make.name} {donor.model.name} {donor.year ? <span className="text-ink-500">({donor.year})</span> : null}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {donor.engineText || ""}{donor.trans ? ` · ${donor.trans.toLowerCase()}` : ""}{donor.bodyType ? ` · ${donor.bodyType}` : ""}{donor.colour ? ` · ${donor.colour}` : ""}{donor.mileageKm ? ` · ${donor.mileageKm.toLocaleString()} km` : ""}
          </p>
        </div>
        <Badge tone={donor.status === "PARTS_AVAILABLE" ? "green" : donor.status === "DISMANTLING" ? "amber" : "gray"}>
          {donor.status === "PARTS_AVAILABLE" ? "Parts available" : donor.status === "DISMANTLING" ? "Being dismantled" : donor.status === "COMPLETED" ? "Dismantled" : "In yard"}
        </Badge>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {images.slice(0, 4).map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={img} alt={`${donor.make.name} ${donor.model.name} photo ${i + 1}`} className="h-36 w-full rounded-xl border border-ink-200 object-cover" />
          ))}
        </div>
      )}

      {donor.notes && (
        <Card className="p-4"><p className="text-sm leading-relaxed text-ink-600">{donor.notes}</p></Card>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-ink-900">Source yard</h2>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-500">
              <Car size={14} /> <Link href={`/breaking-yards/${donor.yard.slug}`} className="font-medium text-ink-800 hover:text-brand-700">{donor.yard.name}</Link>
              {donor.yard.isVerified && <Badge tone="blue">Verified yard</Badge>}
            </p>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-400"><MapPin size={12} /> {donor.yard.town?.name || "Zambia"}</p>
          </div>
          <div className="text-right">
            <Stars rating={donor.yard.ratingAvg} count={donor.yard.ratingCount} />
            {donor.yard.phone && (
              <p className="mt-1 flex items-center justify-end gap-1 text-sm text-ink-600"><Phone size={13} /> {donor.yard.phone}</p>
            )}
            <Link href={`/request-a-part?yard=${donor.yard.id}&make=${donor.make.name}&model=${donor.model.name}`} className="btn-outline btn-sm mt-2 inline-block">
              Ask this yard for a part
            </Link>
          </div>
        </div>
      </Card>

      <div>
        <h2 className="text-lg font-bold text-ink-900">Components from this vehicle</h2>
        <p className="mt-1 text-sm text-ink-500">{available.length} available · {soldCount} sold · every component is tracked individually.</p>
        {available.length === 0 ? (
          <EmptyState title="No components currently available" description="The remaining parts may be reserved or already sold. Ask the yard directly — new components are listed as dismantling progresses." />
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-400">
                  <th className="py-2 pr-3 font-medium">Component</th>
                  <th className="py-2 pr-3 font-medium">Condition</th>
                  <th className="py-2 pr-3 font-medium">Price</th>
                  <th className="py-2 font-medium">Enquire</th>
                </tr>
              </thead>
              <tbody>
                {available.map((part) => (
                  <tr key={part.id} className="border-b border-ink-100 last:border-0">
                    <td className="py-2.5 pr-3 font-medium text-ink-800">
                      {part.name}
                      {part.qualityNote && <span className="block text-xs font-normal text-ink-400">{part.qualityNote}</span>}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-600">{part.partState.toLowerCase()}</td>
                    <td className="py-2.5 pr-3 font-bold text-ink-900">
                      {part.priceOnRequest || !part.price ? "On request" : formatKwacha(part.price)}
                    </td>
                    <td className="py-2.5">
                      <Link href={`/request-a-part?part=${encodeURIComponent(part.name)}&yard=${donor.yard.id}`} className="btn-ghost btn-sm">Enquire</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
