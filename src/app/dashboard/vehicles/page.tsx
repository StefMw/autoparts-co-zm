import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState } from "@/components/ui";
import { AddVehicleForm } from "./add-vehicle-form";
import { removeUserVehicleAction } from "@/app/actions/billing";

export const metadata = { title: "My vehicles" };

export default async function VehiclesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [vehicles, makes] = await Promise.all([
    prisma.userVehicle.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.vehicleMake.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true, models: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, engines: { select: { id: true, size: true, fuel: true, code: true } } } } },
    }),
  ]);
  const allModels = await prisma.vehicleModel.findMany({ select: { id: true, name: true, makeId: true } });
  const allEngines = await prisma.vehicleEngine.findMany({ select: { id: true, size: true, fuel: true, code: true } });
  const modelName = new Map(allModels.map((m) => [m.id, m]));
  const engineRow = new Map(allEngines.map((e) => [e.id, e]));
  const makeName = new Map(makes.map((m) => [m.id, m.name]));

  async function remove(fd: FormData) {
    "use server";
    await removeUserVehicleAction(String(fd.get("vehicleId")));
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">My vehicles</h1>
        <p className="text-sm text-ink-500">Save your vehicles to find parts faster - your garage is pre-selected in vehicle search.</p>
      </div>

      <AddVehicleForm makes={makes.map((m) => ({
        id: m.id, name: m.name,
        models: m.models.map((md) => ({ id: md.id, name: md.name, engines: md.engines.map((e) => ({ id: e.id, name: [e.size, e.fuel?.toLowerCase(), e.code].filter(Boolean).join(" ") })) })),
      }))} />

      {vehicles.length === 0 ? (
        <EmptyState title="No vehicles saved" description="Add your vehicle and we'll match compatible parts instantly." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <Card key={v.id} className="p-4">
              <p className="font-semibold text-ink-900">{v.nickname || `${makeName.get(v.makeId) || ""} ${modelName.get(v.modelId)?.name || ""}`}</p>
              <p className="text-sm text-ink-500">{makeName.get(v.makeId)} {modelName.get(v.modelId)?.name}{v.year ? ` · ${v.year}` : ""}</p>
              <p className="text-xs text-ink-400">
                {v.engineId && engineRow.get(v.engineId) ? [engineRow.get(v.engineId)!.size, engineRow.get(v.engineId)!.fuel?.toLowerCase(), engineRow.get(v.engineId)!.code].filter(Boolean).join(" ") || "engine n/a" : "engine n/a"}
                {v.regPlate ? ` · ${v.regPlate}` : ""}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <a href={`/spare-parts?q=${encodeURIComponent(`${makeName.get(v.makeId) || ""} ${modelName.get(v.modelId)?.name || ""}`.trim())}`} className="btn-outline btn-sm">Find parts</a>
                <form action={remove}>
                  <input type="hidden" name="vehicleId" value={v.id} />
                  <button className="btn-ghost btn-sm text-red-600">Remove</button>
                </form>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
