import { prisma } from "@/lib/db";
import { Card, Badge, Stat } from "@/components/ui";
import { maskSecret } from "@/lib/payments/crypto";
import { decryptJson } from "@/lib/payments/crypto";
import { PaymentsSubnav } from "../subnav";
import { ProviderForm } from "./provider-form";
import { isProviderDown } from "@/lib/payments/providers";

export const metadata = { title: "Admin - Payment providers" };

export default async function ProvidersPage() {
  const configs = await prisma.paymentProviderConfig.findMany();
  const downList = (await import("@/lib/settings")).getSetting;
  const down = (await downList<string[]>("payments.simulate.provider_down", [])) || [];

  const methodNames: Record<string, string> = {
    AIRTEL_MONEY: "Airtel Money", MTN_MOMO: "MTN Mobile Money", ZAMTEL_KWACHA: "Zamtel Kwacha", CARD: "Visa / Mastercard", BANK_TRANSFER: "Bank transfer", MANUAL: "Manual",
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Payment Providers</h1>
        <p className="text-sm text-ink-500">Flutterwave, ZynlePay and DPO Pay (Zambia) - backend processors. Customers only ever see the payment method, never these brands.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/providers" />

      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Providers enabled" value={`${configs.filter((c) => c.enabled).length} / ${configs.length}`} sub="routing uses enabled providers only" tone="blue" />
        <Stat label="Health drills" value={down.length ? down.join(", ") : "none"} sub="simulate provider unavailability" tone={down.length ? "red" : "green"} />
      </div>

      {configs.map((c) => {
        const creds = decryptJson<Record<string, string>>(c.credentialsEnc) || {};
        const isDown = down.includes(c.code);
        return (
          <Card key={c.code} className="p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-ink-900">{c.name}</h2>
              <Badge tone={c.connectionStatus === "CONNECTED" ? "green" : c.connectionStatus === "TEST_MODE" ? "blue" : c.connectionStatus === "DISABLED" ? "gray" : "red"}>{c.connectionStatus === "TEST_MODE" ? "test mode" : c.connectionStatus.toLowerCase()}</Badge>
              <Badge tone={c.mode === "live" ? "green" : "amber"}>{c.mode} mode</Badge>
              <Badge tone={c.enabled ? "green" : "red"}>{c.enabled ? "enabled" : "disabled"}</Badge>
              {isDown && <Badge tone="red">marked unavailable (drill)</Badge>}
            </div>
            <div className="mb-4 grid gap-2 text-xs text-ink-500 sm:grid-cols-2">
              <p>Last successful payment: <b>{c.lastSuccessfulPaymentAt?.toLocaleString("en-ZM") || "none yet"}</b></p>
              <p>Last webhook received: <b>{c.lastWebhookAt?.toLocaleString("en-ZM") || "never"}</b></p>
              <p>Supported methods: <b>{(JSON.parse(c.supportedMethods || "[]") as string[]).map((m) => methodNames[m] || m).join(", ") || "-"}</b></p>
              <p>Stored credentials: <b>{Object.keys(creds).length ? Object.keys(creds).map((k) => `${k}: ${maskSecret(creds[k])}`).join(" · ") : "none yet"}</b></p>
              {c.lastError && <p className="text-red-600 sm:col-span-2">Last error: {c.lastError}</p>}
            </div>
            <ProviderForm
              code={c.code}
              name={c.name}
              enabled={c.enabled}
              mode={c.mode as "test" | "live"}
              supported={JSON.parse(c.supportedMethods || "[]") as string[]}
              isDown={isDown}
              flutterwave={c.code === "FLUTTERWAVE"}
              dpo={c.code === "DPO"}
            />
          </Card>
        );
      })}
    </div>
  );
}
