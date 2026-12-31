"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { buyLeadCreditsAction, subscribeAction } from "@/app/actions/billing";
import { Button, Alert } from "@/components/ui";

export function BuyButton({
  label,
  kind,
  id,
  yearly = false,
  size = "sm",
}: {
  label: string;
  kind: "LEAD_CREDITS" | "SUBSCRIPTION" | "STOREFRONT";
  id?: string;
  yearly?: boolean;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function pay() {
    setError(null);
    start(async () => {
      const res = kind === "LEAD_CREDITS"
        ? await buyLeadCreditsAction({ packageId: id! })
        : kind === "SUBSCRIPTION"
          ? await subscribeAction({ planId: id!, isYearly: yearly })
          : await import("@/app/actions/billing").then((m) => m.buyStorefrontAction({}));
      if (res.ok) {
        // Premium unified checkout: the customer picks Airtel Money / MTN MoMo /
        // Zamtel Kwacha / Visa / Mastercard there. Gateway brands never appear.
        if (res.checkoutUrl) {
          router.push(res.checkoutUrl);
          return;
        }
        router.refresh();
      } else setError(res.error || "Could not start checkout");
    });
  }

  return (
    <div>
      {error && <div className="mb-2"><Alert tone="error">{error}</Alert></div>}
      <Button size={size} onClick={pay} disabled={pending}>{pending ? "Opening checkout..." : label}</Button>
    </div>
  );
}
