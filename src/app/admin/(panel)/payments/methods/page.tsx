import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui";
import { getEnabledMethods, methodLabel, methodDescription } from "@/lib/payments/config";
import { PaymentsSubnav } from "../subnav";
import { MethodToggle } from "./method-toggle";

export const metadata = { title: "Admin - Payment methods" };

export default async function MethodsPage() {
  const [enabled, providers] = await Promise.all([
    getEnabledMethods(),
    prisma.paymentProviderConfig.findMany({ where: { enabled: true } }),
  ]);
  const capable = new Map<string, string[]>();
  for (const p of providers) {
    for (const m of JSON.parse(p.supportedMethods || "[]") as string[]) {
      capable.set(m, [...(capable.get(m) || []), p.code]);
    }
  }
  const ALL = ["AIRTEL_MONEY", "MTN_MOMO", "ZAMTEL_KWACHA", "CARD", "BANK_TRANSFER", "MANUAL"];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Payment Methods</h1>
        <p className="text-sm text-ink-500">Customer-facing methods. A method is shown at checkout only when enabled here AND processable by an active provider.</p>
      </div>
      <PaymentsSubnav current="/admin/payments/methods" />

      <div className="space-y-3">
        {ALL.map((m) => {
          const caps = capable.get(m) || [];
          const isOn = enabled.includes(m as never);
          const offerable = isOn && caps.length > 0;
          return (
            <Card key={m} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-900">{methodLabel(m)}</p>
                <p className="text-xs text-ink-500">{methodDescription(m)}</p>
              </div>
              <div className="flex items-center gap-2">
                {caps.length > 0 ? caps.map((c) => <Badge key={c} tone="blue">{c}</Badge>) : <Badge tone="red">no active provider</Badge>}
                <Badge tone={offerable ? "green" : isOn ? "amber" : "gray"}>
                  {offerable ? "shown at checkout" : isOn ? "hidden - no capable provider" : "disabled"}
                </Badge>
                <MethodToggle method={m} enabled={isOn} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
