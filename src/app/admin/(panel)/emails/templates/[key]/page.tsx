import { prisma } from "@/lib/db";
import { TEMPLATES } from "@/lib/email/templates";
import { notFound } from "next/navigation";
import { Card, Badge } from "@/components/ui";
import { TemplateEditor } from "./template-editor";

export const metadata = { title: "Admin - Edit template" };

export default async function TemplateDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const def = TEMPLATES.find((t) => t.key === key);
  if (!def) notFound();
  const row = await prisma.emailTemplate.findUnique({ where: { key } });

  const values = {
    key,
    subject: row?.subject ?? def.subject,
    heading: row?.heading ?? def.heading,
    body: row?.body ?? def.body,
    ctaText: row?.ctaText ?? def.ctaText ?? "",
    ctaUrl: row?.ctaUrl ?? def.ctaUrl ?? "",
    enabled: row?.enabled ?? true,
    essential: row?.essential ?? def.essential ?? false,
    category: def.category,
    name: def.name,
    variables: def.variables || [],
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-ink-900">{values.name}</h1>
        <span className="font-mono text-xs text-ink-400">{key}</span>
        <Badge tone="gray">{values.category}</Badge>
        {values.essential && <Badge tone="blue">essential - cannot be disabled</Badge>}
        <Badge tone={values.enabled ? "green" : "red"}>{values.enabled ? "enabled" : "disabled"}</Badge>
      </div>

      <TemplateEditor initial={values} />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">Documented variables</h2>
        <p className="mt-1 text-xs text-ink-500">Variables are escaped before rendering - HTML injection from user content is impossible. Every email also receives customer_name, business_name, support_email, site_url and currency.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {values.variables.map((v) => (
            <code key={v} className="rounded bg-ink-100 px-2 py-1 text-xs text-ink-700">{`{{${v}}}`}</code>
          ))}
        </div>
      </Card>
    </div>
  );
}
