"use server";

import { prisma } from "@/lib/db";
import { emitBookingEvent } from "@/lib/email/events";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { bookingRef } from "@/lib/money";
import { getSetting } from "@/lib/settings";

export async function createBookingAction(input: {
  serviceId?: string;
  mechanicId?: string;
  garageId?: string;
  categoryId: string;
  vehicleDesc: string;
  problemDesc: string;
  locationType: "WORKSHOP" | "MOBILE";
  addressText?: string;
  scheduledFor?: string;
}): Promise<{ ok: boolean; bookingId?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to book a service" };
  if (!input.vehicleDesc.trim() || !input.problemDesc.trim()) {
    return { ok: false, error: "Describe your vehicle and the problem" };
  }

  let mechanicId = input.mechanicId;
  let garageId = input.garageId;
  let categoryId = input.categoryId;
  let service: { id: string; name: string; priceType: string; priceFixed: number | null; categoryId: string } | null = null;

  if (input.serviceId) {
    service = await prisma.service.findUnique({ where: { id: input.serviceId } });
    if (!service) return { ok: false, error: "Service not found" };
    categoryId = service.categoryId;
    // Resolve provider from the service if not provided
    if (!mechanicId && !garageId) {
      const s = await prisma.service.findUnique({
        where: { id: input.serviceId },
        include: { mechanic: { select: { id: true } }, garage: { select: { id: true } } },
      });
      mechanicId = s?.mechanicId || undefined;
      garageId = s?.garageId || undefined;
    }
  }
  if (!mechanicId && !garageId) return { ok: false, error: "Select a mechanic or garage" };

  // Resolve a valid service category: explicit -> service -> provider's first service -> platform default
  {
    const valid = categoryId ? await prisma.serviceCategory.findUnique({ where: { id: categoryId } }) : null;
    if (!valid) {
      let resolved: string | null = null;
      if (service) resolved = service.categoryId;
      if (!resolved && mechanicId) {
        const svc = await prisma.service.findFirst({ where: { mechanicId, active: true }, select: { categoryId: true } });
        resolved = svc?.categoryId || null;
      }
      if (!resolved && garageId) {
        const svc = await prisma.service.findFirst({ where: { garageId, active: true }, select: { categoryId: true } });
        resolved = svc?.categoryId || null;
      }
      if (!resolved) {
        const first = await prisma.serviceCategory.findFirst({ orderBy: { sortOrder: "asc" }, select: { id: true } });
        resolved = first?.id || null;
      }
      if (!resolved) return { ok: false, error: "Service categories are not configured yet - please contact support" };
      categoryId = resolved;
    }
  }

  // Provider user id for notification
  let providerUserId: string | null = null;
  if (mechanicId) {
    const m = await prisma.mechanicProfile.findUnique({ where: { id: mechanicId }, select: { userId: true } });
    providerUserId = m?.userId || null;
  } else if (garageId) {
    const g = await prisma.garageProfile.findUnique({ where: { id: garageId }, select: { userId: true } });
    providerUserId = g?.userId || null;
  }

  const booking = await prisma.booking.create({
    data: {
      ref: bookingRef(),
      customerId: user.id,
      serviceId: input.serviceId,
      mechanicId: mechanicId || null,
      garageId: garageId || null,
      categoryId,
      vehicleDesc: input.vehicleDesc.slice(0, 300),
      problemDesc: input.problemDesc.slice(0, 2000),
      locationType: input.locationType,
      addressText: input.addressText?.slice(0, 300),
      scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null,
      status: "PENDING",
    },
  });

  if (providerUserId) {
    await notify(providerUserId, {
      type: "BOOKING",
      title: `New booking request ${booking.ref}`,
      body: `${input.vehicleDesc.slice(0, 60)}: ${input.problemDesc.slice(0, 100)}`,
      link: "/dashboard/bookings",
    });
  }
  await notify(user.id, {
    type: "BOOKING",
    title: `Booking ${booking.ref} submitted`,
    body: "You will be notified when the provider accepts or quotes.",
    link: "/dashboard/bookings",
  });
  await emitBookingEvent(booking.id, "SUBMITTED").catch(() => {});

  return { ok: true, bookingId: booking.id };
}

export async function updateBookingStatusAction(
  bookingId: string,
  status: "ACCEPTED" | "REJECTED" | "QUOTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "CONFIRMED" | "DISPUTED",
  opts?: { quotedAmount?: number; note?: string; cancelReason?: string }
): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in" };

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      mechanic: { include: { user: { select: { id: true } } } },
      garage: { include: { user: { select: { id: true } } } },
      category: { select: { commissionPct: true } },
      customer: { select: { id: true, name: true } },
    },
  });
  if (!booking) return { ok: false, error: "Booking not found" };

  const providerUserId = booking.mechanic?.user.id || booking.garage?.user.id;
  const isProvider = providerUserId === user.id;
  const isCustomer = booking.customerId === user.id;
  if (!isProvider && !isCustomer) return { ok: false, error: "Not your booking" };

  const data: Record<string, unknown> = { status };
  if (status === "QUOTED" && isProvider) {
    data.quotedAmount = opts?.quotedAmount;
    data.providerNote = opts?.note;
  }
  if (status === "ACCEPTED") {
    // commission recorded at acceptance of a priced job
    const amount = booking.quotedAmount || booking.finalAmount;
    if (amount && isProvider) {
      const pct = booking.category?.commissionPct ?? (await getSetting<number>("booking.default_commission_pct", 8));
      data.commissionPct = pct;
      data.commissionAmount = Math.round((amount * pct) / 100) / 100;
    }
  }
  if (status === "COMPLETED" && isProvider) {
    data.completedAt = new Date();
    data.finalAmount = booking.quotedAmount || booking.finalAmount;
  }
  if (status === "CONFIRMED" && isCustomer) {
    data.confirmedAt = new Date();
  }
  if (status === "CANCELLED") {
    data.cancelReason = opts?.cancelReason || "Cancelled by user";
  }

  await prisma.booking.update({ where: { id: bookingId }, data: data as never });

  const counterpart = isProvider ? booking.customerId : providerUserId;
  if (counterpart) {
    await notify(counterpart, {
      type: "BOOKING",
      title: `Booking ${booking.ref} ${status.toLowerCase()}`,
      body: status === "QUOTED" ? `Quotation: K${opts?.quotedAmount?.toLocaleString()}` : undefined,
      link: "/dashboard/bookings",
    });
  }
  // Lifecycle emails to the customer (confirmation, decline, reschedule, completion).
  const emailEvent = status === "ACCEPTED" || status === "CONFIRMED" ? "ACCEPTED"
    : status === "REJECTED" ? "REJECTED"
    : status === "CANCELLED" ? "CANCELLED"
    : status === "COMPLETED" ? "COMPLETED"
    : status === "QUOTED" ? "ACCEPTED"
    : null;
  if (emailEvent && isProvider) {
    await emitBookingEvent(bookingId, emailEvent, opts?.note || opts?.cancelReason).catch(() => {});
  }
  if (status === "COMPLETED" && isProvider) {
    await emitBookingEvent(bookingId, "COMPLETED").catch(() => {});
  }
  return { ok: true };
}
