import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge, StatusBadge, ButtonLink } from "@/components/ui";
import { DonorActions } from "./donor-actions";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Donor vehicles" };

export default async function YardDashboardPage() {
  const user = await getCurrentUser();
  if (!user || !["BREAKING_YARD", "ADMIN"].includes(user.role)) {
    return <EmptyState title="Breaking-yard account required" description="Register as a breaking yard to manage donor vehicles and dismantled parts." action={<ButtonLink href="/register?role=BREAKING_YARD">Register a yard</ButtonLink>} />;
  }
  const yardId = user.yardProfile?.id;
  if (!yardId && user.role !== "ADMIN") {
    return <EmptyState title="Yard profile incomplete" description="Your breaking-yard profile is missing. Contact support@autoparts.co.zm." />;
  }

  const donors = await prisma.donorVehicle.findMany({
    where: yardId ? { yardId } : (user.role === "ADMIN" ? {} : { id: { in: [] as string[] } }),
    orderBy: { createdAt: "desc" },
    include: {
      make: { select: { name: true } },
      model: { select: { name: true } },
      parts: true,
    },
  });

  const totalParts = donors.reduce((n, d) => n + d.parts.length, 0);
  const availableParts = donors.reduce((n, d) => n + d.parts.filter((p) => p.status === "AVAILABLE").length, 0);
  const soldParts = donors.reduce((n, d) => n + d.parts.filter((p) => p.status === "SOLD").length, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Donor vehicles</h1>
          <p className="text-sm text-ink-500">Register vehicles being dismantled and track every component - buyers browse and search by vehicle.</p>
        </div>
        <ButtonLink href="/dashboard/yard/new">Register donor vehicle</ButtonLink>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-4"><p className="text-sm text-ink-500">Donor vehicles</p><p className="text-2xl font-bold">{donors.length}</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">Tracked parts</p><p className="text-2xl font-bold">{totalParts}</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">Available</p><p className="text-2xl font-bold text-green-700">{availableParts}</p></Card>
        <Card className="p-4"><p className="text-sm text-ink-500">Sold</p><p className="text-2xl font-bold text-ink-900">{soldParts}</p></Card>
      </div>

      {donors.length === 0 && (
        <EmptyState
          title="No donor vehicles yet"
          description="Register a vehicle being dismantled - e.g. Toyota Hilux 2016 - and we generate a full parts checklist you can price and publish."
          action={<ButtonLink href="/dashboard/yard/new">Register donor vehicle</ButtonLink>}
        />
      )}

      <div className="space-y-3">
        {donors.map((d) => {
          const donorImages: string[] = (() => { try { return JSON.parse(d.images || "[]"); } catch { return []; } })();
          return (
          <Card key={d.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 gap-3">
                {donorImages[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={donorImages[0]} alt={`${d.make.name} ${d.model.name}`} className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-[10px] text-ink-400">No photo</div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink-900">{d.make.name} {d.model.name} {d.year || ""}</h2>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {d.engineText || d.engineId || "engine n/a"}{d.trans ? ` · ${d.trans.toLowerCase()}` : ""}{d.colour ? ` · ${d.colour}` : ""}
                    {d.mileageKm ? ` · ${d.mileageKm.toLocaleString()} km` : ""}
                    {d.regPlate ? ` · reg ${d.regPlate}` : ""}{d.vinLast4 ? ` · VIN …${d.vinLast4}` : ""}
                  </p>
                </div>
              </div>
              <DonorActions donorId={d.id} />
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <Badge tone="gray">{d.parts.length} parts tracked</Badge>
              <Badge tone="green">{d.parts.filter((p) => p.status === "AVAILABLE").length} available</Badge>
              <Badge tone="dark">{d.parts.filter((p) => p.status === "SOLD").length} sold</Badge>
            </div>

            {d.parts.length > 0 && (
              <div className="mt-3 max-h-56 overflow-y-auto rounded-lg border border-ink-100">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-ink-50 text-left text-xs uppercase text-ink-400">
                    <tr>
                      <th className="p-2 font-medium">Part</th>
                      <th className="p-2 font-medium">Price</th>
                      <th className="p-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.parts.map((p) => (
                      <tr key={p.id} className="border-t border-ink-100">
                        <td className="p-2 font-medium text-ink-800">{p.name}</td>
                        <td className="p-2 text-ink-600">{p.priceOnRequest || p.price === null ? "On request" : formatKwacha(p.price)}</td>
                        <td className="p-2"><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <ButtonLink href={`/dashboard/yard/${d.id}`} size="sm" variant="outline">Manage parts</ButtonLink>
              <ButtonLink href={`/dashboard/listings/new`} size="sm" variant="ghost">Publish a part as a listing</ButtonLink>
            </div>
          </Card>
          );
        })}
      </div>
    </div>
  );
}
