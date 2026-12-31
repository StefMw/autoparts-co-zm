import { prisma } from "@/lib/db";
import { TEMPLATES } from "@/lib/email/templates";
import { Badge, Card } from "@/components/ui";
import Link from "next/link";

export const metadata = { title: "Admin - Email templates" };

const CATEGORY_LABELS: Record<string, string> = {
  ACCOUNT: "Account & security",
  SELLER: "Seller & business",
  BILLING: "Subscriptions & billing",
  BUYER: "Buyer journeys",
  ADMIN: "Administrator alerts",
};

export default async function EmailTemplatesPage() {
  const rows = await prisma.emailTemplate.findMany();
  const enabledMap = new Map(rows.map((r) => [r.key, r.enabled]));
  const groups = new Map<string, typeof TEMPLATES>();
  for (const t of TEMPLATES) {
    groups.set(t.category, [...(groups.get(t.category) || []), t]);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Email templates</h1>
        <p className="text-sm text-ink-500">{TEMPLATES.length} branded templates. Edit copy, subjects and CTAs - essential security emails cannot be disabled.</p>
      </div>

      {[...groups.entries()].map(([cat, list]) => (
        <Card key={cat} className="p-0">
          <div className="border-b border-ink-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-ink-900">{CATEGORY_LABELS[cat] || cat}</h2>
            <p className="text-xs text-ink-400">{list.length} templates</p>
          </div>
          <div className="divide-y divide-ink-50">
            {list.map((t) => {
              const enabled = enabledMap.get(t.key) ?? true;
              return (
                <Link key={t.key} href={`/admin/emails/templates/${t.key}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-ink-50">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-900">{t.name} <span className="font-mono text-xs text-ink-400">{t.key}</span></p>
                    <p className="truncate text-xs text-ink-500">{t.subject}</p>
                  </div>
                  {t.essential && <Badge tone="blue">essential</Badge>}
                  <Badge tone={enabled ? "green" : "red"}>{enabled ? "enabled" : "disabled"}</Badge>
                </Link>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}
