import { getPurposeSettings, methodLabel } from "@/lib/payments/config";
import { Card } from "@/components/ui";
import { PaymentsSubnav } from "../subnav";
import { FeeForm } from "./fee-form";

export const metadata = { title: "Admin - Payment fees" };

const PURPOSES = ["SUBSCRIPTION", "PROMOTION", "LEAD_CREDITS", "ADVERTISING", "BOOKING", "BOOKING_COMMISSION", "VERIFICATION", "STOREFRONT"];

export default async function FeesPage() {
  const settings = await Promise.all(PURPOSES.map((p) => getPurposeSettings(p as never)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Payment Fees</h1>
        <p className="text-sm text-ink-500">Transaction fee policy per payment type: percentage + fixed, and who absorbs the cost.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/fees" />

      <div className="space-y-3">
        {PURPOSES.map((p, i) => (
          <Card key={p} className="p-4">
            <FeeForm
              purpose={p}
              percent={settings[i].fee?.percent ?? 2.9}
              fixed={settings[i].fee?.fixed ?? 1}
              whoPays={settings[i].fee?.whoPays || "platform"}
              methods={(settings[i].enabledMethods || []).map((m) => methodLabel(m)).join(", ")}
            />
          </Card>
        ))}
      </div>
    </div>
  );
}
