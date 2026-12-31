"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Card } from "@/components/ui";
import { Phone, ChevronRight, CreditCard, Building2, Wallet } from "lucide-react";

interface Props {
  ref_: string;
  amountLabel: string;
  methods: string[];
  labels: Record<string, string>;
  descriptions: Record<string, string>;
  icons: Record<string, string>;
  defaultPhone: string;
}

const MOMO = new Set(["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA"]);

export function CheckoutClient({ ref_, amountLabel, methods, labels, descriptions, icons, defaultPhone }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [phone, setPhone] = useState(defaultPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualInfo, setManualInfo] = useState<string | null>(null);

  const proceed = async (method: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/payments/${ref_}/method`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, phone: MOMO.has(method) ? phone : undefined }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: string; checkoutUrl?: string; manual?: boolean; instructions?: string };
      if (!res.ok || data.error) {
        setError(data.error || "Could not start the payment. Please try again.");
        return;
      }
      // Offline/manual flow: show the real payment instructions on this page
      // and point the customer to billing to submit their reference. The
      // payment only activates after an administrator confirms the money.
      if (data.manual || data.status === "AWAITING_VERIFICATION") {
        setManualInfo(data.instructions || "Pay using the instructions below, then submit your payment reference from Billing for verification.");
        return;
      }
      const url = data.checkoutUrl || "";
      if (url.startsWith("http")) {
        window.location.href = url; // provider-hosted page (real gateway)
        return;
      }
      router.push(`/checkout/${ref_}/processing`);
    } finally {
      setBusy(false);
    }
  };

  if (manualInfo) {
    return (
      <div className="space-y-4">
        <Alert tone="info">
          <b>Complete your payment offline.</b> Use the details below from your banking or mobile money app, then open Billing and submit the
          transaction reference. Your order is confirmed only after our team verifies the payment - nothing is activated before that.
        </Alert>
        <Card className="p-5">
          <p className="text-sm font-semibold text-ink-900">Payment instructions</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">{manualInfo}</p>
          <p className="mt-3 text-xs text-ink-400">Reference: <span className="font-mono font-semibold text-ink-700">{ref_}</span> · Amount: <strong>{amountLabel}</strong></p>
        </Card>
        <button className="btn-primary w-full sm:w-auto" onClick={() => router.push("/dashboard/billing")}>
          Go to billing to submit your reference
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500">Payment method</h2>
      {error && <Alert tone="error">{error}</Alert>}

      <div className="grid gap-3">
        {methods.map((m) => {
          const isSel = selected === m;
          return (
            <div key={m} className={`rounded-xl border-2 bg-white p-0 transition ${isSel ? "border-brand-500 shadow-lift" : "border-ink-200 hover:border-ink-300"}`}>
              <button
                type="button"
                onClick={() => setSelected(isSel ? null : m)}
                className="flex w-full items-center gap-4 rounded-t-xl px-4 py-3.5 text-left"
                aria-expanded={isSel}
              >
                <MethodBadge icon={icons[m]} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-900">{labels[m]}</span>
                  <span className="block text-xs text-ink-500">{descriptions[m]}</span>
                </span>
                <ChevronRight size={16} className={`shrink-0 text-ink-400 transition ${isSel ? "rotate-90" : ""}`} />
              </button>

              {isSel && (
                <div className="border-t border-ink-100 px-4 py-4">
                  {MOMO.has(m) ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void proceed(m);
                      }}
                      className="space-y-3"
                    >
                      <label className="label" htmlFor={`phone-${m}`}>
                        Mobile money number
                      </label>
                      <div className="relative">
                        <Phone size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                        <input
                          id={`phone-${m}`}
                          className="input pl-9"
                          inputMode="tel"
                          placeholder="e.g. 0977 123 456"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                      <p className="hint">
                        You will confirm the payment on your phone. Amount: <strong>{labels[m]} is charged in Zambian Kwacha (ZMW)</strong>.
                      </p>
                      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
                        {busy ? "Starting..." : `Pay with ${labels[m]}`}
                      </button>
                    </form>
                  ) : m === "CARD" ? (
                    <button type="button" className="btn-primary w-full sm:w-auto" disabled={busy} onClick={() => void proceed(m)}>
                      {busy ? "Opening secure checkout..." : "Continue to secure card checkout"}
                    </button>
                  ) : (
                    <button type="button" className="btn-outline w-full sm:w-auto" disabled={busy} onClick={() => void proceed(m)}>
                      {busy ? "Preparing instructions..." : "Use bank / offline transfer"}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MethodBadge({ icon }: { icon: string }) {
  const base = "flex h-10 w-14 shrink-0 items-center justify-center rounded-lg";
  if (icon === "red") {
    return (
      <span className={`${base} bg-red-600 text-white`}>
        <Wallet size={18} />
      </span>
    );
  }
  if (icon === "yellow") {
    return (
      <span className={`${base} bg-yellow-400 text-yellow-950`}>
        <Wallet size={18} />
      </span>
    );
  }
  if (icon === "green") {
    return (
      <span className={`${base} bg-green-600 text-white`}>
        <Wallet size={18} />
      </span>
    );
  }
  if (icon === "bank") {
    return (
      <span className={`${base} bg-ink-800 text-white`}>
        <Building2 size={18} />
      </span>
    );
  }
  return (
    <span className={`${base} bg-blue-700 text-white`}>
      <CreditCard size={18} />
    </span>
  );
}
