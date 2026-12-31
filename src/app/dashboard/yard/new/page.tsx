import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { DonorForm } from "./donor-form";

export const metadata = { title: "Register donor vehicle" };

export default async function NewDonorPage() {
  const user = await getCurrentUser();
  if (!user || !["BREAKING_YARD", "ADMIN"].includes(user.role)) redirect("/dashboard/yard");

  const makes = await prisma.vehicleMake.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, models: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, engines: { select: { id: true, size: true, fuel: true, code: true } } } } },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-ink-900">Register a donor vehicle</h1>
      <DonorForm
        makes={makes.map((m) => ({
          id: m.id, name: m.name,
          models: m.models.map((md) => ({
            id: md.id, name: md.name,
            engines: md.engines.map((e) => ({ id: e.id, name: [e.size, e.fuel?.toLowerCase(), e.code].filter(Boolean).join(" ") })),
          })),
        }))}
      />
    </div>
  );
}
