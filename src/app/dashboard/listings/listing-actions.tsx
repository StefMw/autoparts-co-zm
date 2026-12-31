"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setListingStatusAction, renewListingAction, deleteListingAction, duplicateListingAction } from "@/app/actions/listings";
import { buyPromotionAction } from "@/app/actions/billing";
import { Button, Alert } from "@/components/ui";
import { useState } from "react";
import { Megaphone } from "lucide-react";

export function ListingRowActions({
  productId,
  status,
  promos,
}: {
  productId: string;
  status: string;
  promos: { code: string; name: string; price: number; durationDays: number }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [payOpen, setPayOpen] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else setError(res.error || "Action failed");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {error && <div className="w-full"><Alert tone="error">{error}</Alert></div>}
      {info && <div className="w-full"><Alert tone="info">{info}</Alert></div>}
      {status === "ACTIVE" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setListingStatusAction(productId, "PAUSED"))}>Pause</Button>
      )}
      {(status === "PAUSED" || status === "EXPIRED") && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setListingStatusAction(productId, "ACTIVE"))}>Activate</Button>
      )}
      {status !== "SOLD" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setListingStatusAction(productId, "SOLD"))}>Mark sold</Button>
      )}
      {(status === "EXPIRED" || status === "SOLD") && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => renewListingAction(productId))}>Renew 30d</Button>
      )}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => duplicateListingAction(productId))}>Duplicate</Button>
      <Button size="sm" variant="ghost" className="text-brand-700" onClick={() => setPromoOpen((v) => !v)}><Megaphone size={13} /> Boost</Button>
      <Button size="sm" variant="ghost" className="text-red-600" disabled={pending} onClick={() => { if (confirm("Delete this listing permanently?")) run(() => deleteListingAction(productId)); }}>Delete</Button>

      {promoOpen && (
        <div className="w-full rounded-lg border border-ink-200 bg-ink-50 p-3">
          <p className="mb-2 text-xs font-semibold text-ink-700">Buy a promotion</p>
          <div className="flex flex-wrap gap-2">
            {promos.map((p) => (
              <Button key={p.code} size="sm" variant="outline" disabled={pending} onClick={() => setPayOpen(p.code)}>
                {p.name} - K{p.price} / {p.durationDays}d
              </Button>
            ))}
          </div>
          {payOpen && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-ink-600">Choose your payment method (Airtel Money, MTN, Zamtel or card) at the secure checkout - the promotion activates right after payment verification:</p>
              <Button size="sm" disabled={pending} onClick={() => run(async () => {
                const res = await buyPromotionAction({ productId, promoCode: payOpen });
                if (res.ok && res.checkoutUrl) router.push(res.checkoutUrl);
                return res;
              })}>Continue to secure checkout</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
