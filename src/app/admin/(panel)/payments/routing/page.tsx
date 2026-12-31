import { prisma } from "@/lib/db";
import { Card, Alert } from "@/components/ui";
import { getRouting, getGlobalPaymentSettings, methodLabel } from "@/lib/payments/config";
import { PaymentsSubnav } from "../subnav";
import { RoutingForm } from "./routing-form";

export const metadata = { title: "Admin - Provider routing" };

export default async function RoutingPage() {
  const [routing, providers, global] = await Promise.all([
    getRouting(),
    prisma.paymentProviderConfig.findMany(),
    getGlobalPaymentSettings(),
  ]);
  const capable = new Set<string>();
  for (const p of providers) {
    if (!p.enabled) continue;
    for (const m of JSON.parse(p.supportedMethods || "[]")) capable.add(m);
  }
  const METHODS = ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Provider Routing</h1>
        <p className="text-sm text-ink-500">Which backend gateway processes each payment method. Failover is validated against real provider capabilities before every charge.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/routing" />

      {!global.autoFailover && <Alert tone="warning">Automatic failover is currently DISABLED in Payment Settings. Payments always use the primary provider.</Alert>}

      <div className="space-y-3">
        {METHODS.map((m) => (
          <Card key={m} className="p-4">
            <RoutingForm
              method={m}
              label={methodLabel(m)}
              primary={routing[m]?.primary || "FLUTTERWAVE"}
              secondary={routing[m]?.secondary || ""}
              tertiary={routing[m]?.tertiary || ""}
              capable={capable}
            />
          </Card>
        ))}
      </div>
    </div>
  );
}
