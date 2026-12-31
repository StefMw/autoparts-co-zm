import { getGlobalPaymentSettings, getPurposeSettings } from "@/lib/payments/config";
import { Card, Alert } from "@/components/ui";
import { PaymentsSubnav } from "../subnav";
import { SettingsForm } from "./settings-form";
import { PurposeForm } from "./purpose-form";

export const metadata = { title: "Admin - Payment settings" };

const PURPOSES = ["SUBSCRIPTION", "PROMOTION", "LEAD_CREDITS", "ADVERTISING", "BOOKING", "BOOKING_COMMISSION", "VERIFICATION", "STOREFRONT"];
const METHOD_OPTIONS: [string, string][] = [
  ["AIRTEL_MONEY", "Airtel Money"],
  ["MTN_MOMO", "MTN Mobile Money"],
  ["ZAMTEL_KWACHA", "Zamtel Kwacha"],
  ["CARD", "Visa / Mastercard"],
  ["BANK_TRANSFER", "Bank transfer"],
  ["MANUAL", "Manual"],
];

export default async function PaymentSettingsPage() {
  const global = await getGlobalPaymentSettings();
  const perPurpose = await Promise.all(PURPOSES.map((p) => getPurposeSettings(p as never)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Payment Settings</h1>
        <p className="text-sm text-ink-500">Central payment rules engine (task 36): limits, expiry, failover and per-payment-type configuration.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/settings" />

      <SettingsForm global={global} />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">Per payment type</h2>
        <p className="mb-1 mt-1 text-xs text-ink-500">Each marketplace purchase type can have its own allowed methods, limits and failover behaviour. Defaults inherit from the global settings above.</p>
        <Alert tone="info">Do not assume all payment types share gateway settings - subscriptions may allow bank transfer while boosts may be card-only.</Alert>
      </Card>

      <div className="space-y-3">
        {PURPOSES.map((p, i) => (
          <Card key={p} className="p-4">
            <PurposeForm
              purpose={p}
              methods={perPurpose[i].enabledMethods as string[]}
              minAmount={perPurpose[i].minAmount}
              maxAmount={perPurpose[i].maxAmount}
              expiryMinutes={perPurpose[i].expiryMinutes}
              autoFailover={perPurpose[i].autoFailover}
              options={METHOD_OPTIONS}
            />
          </Card>
        ))}
      </div>
    </div>
  );
}
