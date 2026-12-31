import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { PlanEditor, PromotionEditor, LeadPackageEditor, SettingRow } from "./editors";

export const metadata = { title: "Admin - Monetization" };

export default async function AdminMonetizationPage() {
  const [plans, promos, packs, settings] = await Promise.all([
    prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.promotionProduct.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.leadPackage.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.platformSetting.findMany({ orderBy: [{ group: "asc" }, { key: "asc" }] }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Monetization engine</h1>
        <p className="text-sm text-ink-500">
          Every price, limit and business rule in the platform is controlled here - no code deployments needed. This is
          the business control centre for subscriptions, promotions, lead credits and platform settings.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Subscription plans</h2>
        <PlanEditor
          plans={plans.map((p) => ({
            id: p.id, code: p.code, audience: p.audience, name: p.name,
            priceMonthly: p.priceMonthly, priceYearly: p.priceYearly,
            activeListingLimit: p.activeListingLimit, leadCreditsPerMonth: p.leadCreditsPerMonth, active: p.active,
          }))}
        />
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Listing promotions</h2>
        <PromotionEditor promos={promos.map((p) => ({ id: p.id, code: p.code, name: p.name, price: p.price, durationDays: p.durationDays, active: p.active }))} />
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Lead credit packages</h2>
        <LeadPackageEditor packs={packs.map((p) => ({ id: p.id, name: p.name, credits: p.credits, price: p.price, active: p.active }))} />
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Platform settings</h2>
        <p className="text-sm text-ink-500">Commission rates, listing duration, payment instructions, fees and feature flags.</p>
        <div className="mt-3 space-y-2">
          {settings.map((s) => (
            <SettingRow
              key={s.key}
              settingKey={s.key}
              value={s.value.replace(/^"|"$/g, "")}
              type={s.type}
              label={s.label || s.key}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}
