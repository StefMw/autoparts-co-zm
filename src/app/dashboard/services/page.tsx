import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge, ButtonLink } from "@/components/ui";
import { ServiceForm } from "./service-form";
import { deleteServiceAction } from "@/app/actions/catalog";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const user = await getCurrentUser();
  if (!user || !["MECHANIC", "GARAGE"].includes(user.role)) {
    return <EmptyState title="Mechanic or garage account required" />;
  }
  const isMech = user.role === "MECHANIC";
  const profile = isMech ? user.mechanicProfile : user.garageProfile;
  if (!profile) return <EmptyState title="Profile missing" />;

  const [services, serviceCategories, availability] = await Promise.all([
    prisma.service.findMany({
      where: isMech ? { mechanicId: profile.id } : { garageId: profile.id },
      orderBy: { name: "asc" },
      include: { category: { select: { name: true } }, _count: { select: { bookings: true } } },
    }),
    prisma.serviceCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    isMech ? prisma.mechanicAvailability.findMany({ where: { mechanicId: profile.id }, orderBy: { weekday: "asc" } }) : Promise.resolve([]),
  ]);

  async function remove(fd: FormData) {
    "use server";
    await deleteServiceAction(String(fd.get("serviceId")));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Services {isMech ? "& availability" : ""}</h1>
          <p className="text-sm text-ink-500">Your bookable services. Fixed prices bind you; quote-based services get confirmed with the customer first.</p>
        </div>
        <ButtonLink href={isMech ? `/mechanics/${profile.slug}` : `/garages/${profile.slug}`} variant="outline" size="sm">View public profile</ButtonLink>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Add a service</h2>
        <div className="mt-3"><ServiceForm serviceCategories={serviceCategories} /></div>
      </Card>

      <div className="space-y-2">
        {services.map((s) => (
          <Card key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-ink-900">{s.name}</p>
                {!s.active && <Badge tone="gray">inactive</Badge>}
              </div>
              <p className="text-xs text-ink-400">
                {s.category.name} · {s.priceType === "FIXED" ? `fixed ${formatKwacha(s.priceFixed || 0)}` : s.priceType === "FROM" ? `from ${formatKwacha(s.priceFrom || 0)}` : "quote on request"}
                {s.durationMins ? ` · ~${s.durationMins} min` : ""} · {s.locationType === "MOBILE" ? "mobile" : s.locationType === "BOTH" ? "workshop or mobile" : "at workshop"} · {s._count.bookings} bookings
              </p>
              {s.description && <p className="mt-1 text-sm text-ink-500">{s.description}</p>}
            </div>
            <form action={remove}>
              <input type="hidden" name="serviceId" value={s.id} />
              <button className="btn-ghost btn-sm text-red-600">Delete</button>
            </form>
          </Card>
        ))}
        {services.length === 0 && <EmptyState title="No services yet" description="Add the services you offer so customers can book you." />}
      </div>

      {isMech && <AvailabilityCard availability={availability} />}
    </div>
  );
}

function AvailabilityCard({ availability }: { availability: { weekday: number; startMins: number; endMins: number; enabled: boolean }[] }) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Weekly availability</h2>
      <p className="text-sm text-ink-500">Customers can book within these windows.</p>
      <div className="mt-3 space-y-2">
        {days.map((d, i) => {
          const a = availability.find((x) => x.weekday === i);
          return (
            <div key={d} className="flex items-center justify-between rounded-lg border border-ink-100 p-2.5 text-sm">
              <span className="font-medium text-ink-800">{d}</span>
              <span className="text-ink-500">
                {a && a.enabled ? `${String(Math.floor(a.startMins / 60)).padStart(2, "0")}:${String(a.startMins % 60).padStart(2, "0")} - ${String(Math.floor(a.endMins / 60)).padStart(2, "0")}:${String(a.endMins % 60).padStart(2, "0")}` : "closed"}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
