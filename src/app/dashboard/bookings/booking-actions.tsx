"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { providerBookingAction, customerBookingAction, payBookingAction, rescheduleBookingAction, payCommissionAction } from "@/app/actions/billing";
import { Button, Input, Alert } from "@/components/ui";

export function CommissionPayButton({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="w-full">
      {error && <Alert tone="error">{error}</Alert>}
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await payCommissionAction({ bookingId });
            if (res.ok && res.checkoutUrl) router.push(res.checkoutUrl);
            else setError(res.error || "Failed to start commission payment");
          })
        }
      >
        Pay platform commission at secure checkout
      </Button>
    </div>
  );
}

export function BookingProviderActions({ bookingId, status }: { bookingId: string; status: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [amount, setAmount] = useState("");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else setError(res.error || "Failed");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <div className="w-full"><Alert tone="error">{error}</Alert></div>}
      {(status === "PENDING" || status === "QUOTED") && (
        <>
          <Button size="sm" disabled={pending} onClick={() => run(() => providerBookingAction(bookingId, "ACCEPT"))}>Accept</Button>
          {!quoting ? (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setQuoting(true)}>Send quote</Button>
          ) : (
            <>
              <Input type="number" min={1} placeholder="Quote (K)" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-40" />
              <Button size="sm" disabled={pending || !amount} onClick={() => run(async () => {
                const res = await providerBookingAction(bookingId, "QUOTE", parseFloat(amount));
                if (res.ok) setQuoting(false);
                return res;
              })}>
                Send
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setQuoting(false)}>Cancel</Button>
            </>
          )}
          <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => run(() => providerBookingAction(bookingId, "REJECT"))}>Decline</Button>
        </>
      )}
      {status === "ACCEPTED" && (
        <Button size="sm" disabled={pending} onClick={() => run(() => providerBookingAction(bookingId, "COMPLETE"))}>Mark complete</Button>
      )}
      {!['CANCELLED', 'COMPLETED', 'REJECTED'].includes(status) && <RescheduleControl bookingId={bookingId} onDone={run} />}
    </div>
  );
}

function RescheduleControl({ bookingId, onDone }: { bookingId: string; onDone: (fn: () => Promise<{ ok: boolean; error?: string }>) => void }) {
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState("");
  return (
    <>
      {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Reschedule</Button>}
      {open && (
        <>
          <Input type="datetime-local" className="w-56" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="New date and time" />
          <Button size="sm" disabled={!when} onClick={() => onDone(() => rescheduleBookingAction(bookingId, new Date(when).toISOString()))}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        </>
      )}
    </>
  );
}

export function BookingCustomerActions({ bookingId, status, quotedAmount }: { bookingId: string; status: string; quotedAmount: number | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else setError(res.error || "Failed");
    });
  }

  function pay() {
    start(async () => {
      const res = await payBookingAction({ bookingId });
      if (res.ok && res.checkoutUrl) {
        router.push(res.checkoutUrl);
        return;
      }
      setError(res.error || "Failed");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <div className="w-full"><Alert tone="error">{error}</Alert></div>}
      {info && <div className="w-full"><Alert tone="info">{info}</Alert></div>}
      {status === "QUOTED" && quotedAmount && (
          <Button size="sm" disabled={pending} onClick={() => pay()}>Pay {quotedAmount ? `K${quotedAmount}` : ""} at secure checkout</Button>
      )}
      {(status === "ACCEPTED" || status === "CONFIRMED") && (
        <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => { if (confirm("Cancel this booking?")) run(() => customerBookingAction(bookingId, "CANCEL")); }}>Cancel</Button>
      )}
      {!['CANCELLED', 'COMPLETED', 'REJECTED'].includes(status) && <RescheduleControl bookingId={bookingId} onDone={run} />}
    </div>
  );
}
