"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { respondOfferFromDashboardAction } from "@/app/actions/listings";
import { Button, Input, Alert } from "@/components/ui";

export function OfferActionsClient({ offerId }: { offerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [countering, setCountering] = useState(false);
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
      {!countering ? (
        <>
          <Button size="sm" disabled={pending} onClick={() => run(() => respondOfferFromDashboardAction(offerId, "ACCEPT"))}>Accept</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setCountering(true)}>Counter</Button>
          <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => run(() => respondOfferFromDashboardAction(offerId, "REJECT"))}>Decline</Button>
        </>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            placeholder="Counter amount (K)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-44"
          />
          <Button
            size="sm"
            disabled={pending || !amount}
            onClick={() => run(() => respondOfferFromDashboardAction(offerId, "COUNTER", parseFloat(amount)))}
          >
            Send counter
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setCountering(false)}>Cancel</Button>
        </div>
      )}
    </div>
  );
}
