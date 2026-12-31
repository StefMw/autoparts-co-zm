import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import type { BookingStatus } from "@prisma/client";
import { Card, EmptyState, StatusBadge, Badge, Tabs, Pagination } from "@/components/ui";
import { BookingProviderActions, BookingCustomerActions, CommissionPayButton } from "./booking-actions";
import { ReviewDialog } from "./review-dialog";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Bookings" };

const PER_PAGE = 10;

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const { filter = "all", page: pageRaw } = await searchParams;
  const page = Math.max(1, parseInt(pageRaw || "1", 10) || 1);
  const user = await getCurrentUser();
  if (!user) return null;
  const isProvider = ["MECHANIC", "GARAGE"].includes(user.role) || user.role === "ADMIN";

  const ownership = isProvider
    ? (user.mechanicProfile?.id || user.garageProfile?.id
        ? { OR: [{ mechanicId: user.mechanicProfile?.id }, { garageId: user.garageProfile?.id }] }
        : { id: { in: [] as string[] } })
    : { customerId: user.id };
  const statusFilter = ["PENDING", "QUOTED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(filter) ? (filter as BookingStatus) : undefined;
  const where = { ...ownership, ...(statusFilter ? { status: statusFilter } : {}) };

  const [bookings, total, counts] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        category: { select: { name: true, commissionPct: true } },
        customer: { select: { name: true, phone: true } },
        mechanic: { select: { id: true, displayName: true } },
        garage: { select: { id: true, name: true } },
        reviews: { select: { id: true } },
      },
    }),
    prisma.booking.count({ where }),
    prisma.booking.groupBy({ by: ["status"], where: ownership, _count: true }),
  ]);
  const countFor = (s: string) => counts.find((c) => c.status === s)?._count || 0;
  const allCount = counts.reduce((n, c) => n + c._count, 0);

  const tabs = [
    { key: "all", label: "All", count: allCount },
    { key: "PENDING", label: "New", count: countFor("PENDING") },
    { key: "QUOTED", label: "Quoted", count: countFor("QUOTED") },
    { key: "ACCEPTED", label: "Accepted", count: countFor("ACCEPTED") + countFor("CONFIRMED") },
    { key: "IN_PROGRESS", label: "In progress", count: countFor("IN_PROGRESS") },
    { key: "COMPLETED", label: "Completed", count: countFor("COMPLETED") },
    { key: "CANCELLED", label: "Cancelled", count: countFor("CANCELLED") + countFor("REJECTED") },
  ].map((t) => ({ key: t.key, label: t.label, href: t.key === "all" ? "/dashboard/bookings" : `/dashboard/bookings?filter=${t.key}`, count: t.count }));

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Bookings</h1>
      <p className="text-sm text-ink-500">
        {isProvider
          ? "Service requests from customers. Quote first where pricing needs confirmation, accept firm bookings, and mark jobs complete."
          : "Your service bookings with mechanics and garages."}
      </p>

      <Tabs tabs={tabs} current={filter} />

      {bookings.length === 0 && (
        <EmptyState
          title="No bookings yet"
          description={isProvider ? "Customers book you from your public profile and services." : "Find a mechanic or garage and book a service."}
          action={isProvider ? undefined : <a href="/mechanics" className="btn-primary">Find a mechanic</a>}
        />
      )}

      <div className="space-y-3">
        {bookings.map((b) => (
          <Card key={b.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-ink-900">{b.category.name}</h2>
                  <Badge tone="gray">{b.ref}</Badge>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-1 text-xs text-ink-400">
                  {isProvider ? `Customer: ${b.customer.name}${b.customer.phone ? ` · ${b.customer.phone}` : ""}` : `${b.mechanic?.displayName || b.garage?.name}`} · created {b.createdAt.toDateString()}
                  {b.scheduledFor ? ` · scheduled ${b.scheduledFor.toLocaleString("en-ZM")}` : ""}
                </p>
                {b.vehicleDesc && <p className="mt-1 text-xs text-ink-500">Vehicle: {b.vehicleDesc}</p>}
                {b.problemDesc && <p className="mt-1 text-sm text-ink-600">{b.problemDesc}</p>}
                <p className="mt-1 text-xs text-ink-400">
                  {b.locationType === "MOBILE" ? "Mobile service" : "At workshop"}{b.addressText ? ` · ${b.addressText}` : ""}
                </p>
              </div>
              <div className="text-right">
                {b.quotedAmount && <p className="font-bold text-ink-900">Quote: {formatKwacha(b.quotedAmount)}</p>}
                {b.finalAmount && <p className="text-sm text-ink-500">Final: {formatKwacha(b.finalAmount)}</p>}
                {isProvider && b.status === "COMPLETED" && b.commissionAmount && (
                  <p className="text-xs text-amber-700">Commission {b.commissionPct}%: {formatKwacha(b.commissionAmount)}</p>
                )}
              </div>
            </div>
            <div className="mt-3">
              {isProvider ? (
                <BookingProviderActions bookingId={b.id} status={b.status} />
              ) : (
                <BookingCustomerActions bookingId={b.id} status={b.status} quotedAmount={b.quotedAmount} />
              )}
            </div>
            {isProvider && b.status === "COMPLETED" && b.commissionAmount && b.commissionAmount > 0 && (
              <div className="mt-2 max-w-sm">
                <CommissionPayButton bookingId={b.id} />
              </div>
            )}
            {!isProvider && b.status === "COMPLETED" && b.reviews.length === 0 && (b.mechanic || b.garage) && (
              <div className="mt-2">
                <ReviewDialog
                  targetType={b.mechanic ? "MECHANIC" : "GARAGE"}
                  targetId={(b.mechanic?.id || b.garage?.id) as string}
                  bookingId={b.id}
                  providerName={b.mechanic?.displayName || b.garage?.name || "the provider"}
                />
              </div>
            )}
          </Card>
        ))}
      </div>

      {total > PER_PAGE && (
        <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} basePath="/dashboard/bookings" query={{ filter: statusFilter ? filter : undefined }} />
      )}
    </div>
  );
}
