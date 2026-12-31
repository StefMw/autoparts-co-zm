"use client";

import { useState, useTransition } from "react";
import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { createBookingAction } from "@/app/actions/bookings";
import { Alert, Field, Select, Textarea, Input, Button } from "@/components/ui";

interface ServiceLite {
  id: string;
  name: string;
  priceType: string;
  priceFixed: number | null;
  priceFrom: number | null;
}

export function BookingDialog({
  providerKind,
  providerId,
  providerName,
  providerUserId,
  services,
  categories,
}: {
  providerKind: "MECHANIC" | "GARAGE";
  providerId: string;
  providerName: string;
  providerUserId?: string;
  services?: ServiceLite[];
  categories?: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>(categories?.[0]?.id || "");
  const [vehicleDesc, setVehicleDesc] = useState("");
  const [problemDesc, setProblemDesc] = useState("");
  const [locationType, setLocationType] = useState<"WORKSHOP" | "MOBILE">(providerKind === "GARAGE" ? "WORKSHOP" : "MOBILE");
  const [addressText, setAddressText] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function submit() {
    setError(null);
    start(async () => {
      const res = await createBookingAction({
        serviceId: serviceId || undefined,
        mechanicId: providerKind === "MECHANIC" ? providerId : undefined,
        garageId: providerKind === "GARAGE" ? providerId : undefined,
        categoryId: serviceId ? "" : categoryId || "",
        vehicleDesc,
        problemDesc,
        locationType,
        addressText: addressText || undefined,
        scheduledFor: scheduledFor || undefined,
      });
      if (res.ok) {
        setOpen(false);
        router.push("/dashboard/bookings?tab=upcoming");
      } else {
        setError(res.error || "Could not create the booking");
      }
    });
  }

  const selectedService = services?.find((s) => s.id === serviceId);
  const priceText = selectedService
    ? selectedService.priceType === "FIXED"
      ? `K${selectedService.priceFixed?.toLocaleString()} fixed`
      : selectedService.priceType === "FROM"
        ? `from K${selectedService.priceFrom?.toLocaleString()}`
        : "quotation provided first"
    : "quotation provided first";

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary mt-3 w-full">
        <CalendarPlus size={16} /> Book now
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-lift">
            <h2 className="text-lg font-semibold">Book {providerName}</h2>
            <p className="mt-0.5 text-xs text-ink-500">Pricing: {priceText}</p>
            {error && <div className="mt-3"><Alert tone="error">{error}{error.includes("log in") && <> <a href="/login" className="underline">Log in</a> or <a href="/register" className="underline">register</a> first.</>}</Alert></div>}
            <div className="mt-4 space-y-3">
              {services && services.length > 0 && (
                <Field label="Service">
                  <Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                    <option value="">Describe my own problem (get a quote)</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              {categories && categories.length > 0 && !serviceId && (
                <Field label="Service category" required>
                  <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Your vehicle" required>
                <Input placeholder="e.g. Toyota Hilux 2016, 2.8 diesel, BAX 1234" value={vehicleDesc} onChange={(e) => setVehicleDesc(e.target.value)} />
              </Field>
              <Field label="Describe the problem or job" required>
                <Textarea className="min-h-24" placeholder="What's wrong, when it started, what you've tried…" value={problemDesc} onChange={(e) => setProblemDesc(e.target.value)} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Service location">
                  <Select value={locationType} onChange={(e) => setLocationType(e.target.value as never)}>
                    <option value="WORKSHOP">At their workshop</option>
                    <option value="MOBILE">Come to me (mobile)</option>
                  </Select>
                </Field>
                <Field label="Preferred date & time">
                  <Input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
                </Field>
              </div>
              {locationType === "MOBILE" && (
                <Field label="Your address / area">
                  <Input placeholder="e.g. Kabulonga, Lusaka" value={addressText} onChange={(e) => setAddressText(e.target.value)} />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={submit} disabled={pending}>{pending ? "Sending…" : "Submit booking"}</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
