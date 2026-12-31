"use client";

import { useTransition, useState } from "react";
import { Button, Alert, Card, Input, Textarea, Field } from "@/components/ui";
import { adminSaveTemplateAction, adminToggleTemplateAction, adminResetTemplateAction, adminSendTestEmailAction, previewTemplateHtml } from "../../actions";

interface Tpl {
  key: string;
  subject: string;
  heading: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  enabled: boolean;
  essential: boolean;
  category: string;
  name: string;
  variables: string[];
}

export function TemplateEditor({ initial }: { initial: Tpl }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [testTo, setTestTo] = useState("admin@autoparts.co.zm");

  const save = () => start(async () => {
    const res = await adminSaveTemplateAction(form);
    setMsg(res.ok ? { tone: "success", text: "Template saved - future emails use this copy." } : { tone: "error", text: res.error || "Save failed" });
  });

  const toggle = (enabled: boolean) => start(async () => {
    const res = await adminToggleTemplateAction(form.key, enabled);
    if (res.ok) setForm({ ...form, enabled });
    setMsg(res.ok ? { tone: "success", text: enabled ? "Template enabled." : "Template disabled." } : { tone: "error", text: res.error || "Failed" });
  });

  const reset = () => start(async () => {
    const res = await adminResetTemplateAction(form.key);
    if (res.ok) {
      setMsg({ tone: "success", text: "Restored the original copy." });
      window.location.reload();
    }
  });

  const sendTest = () => start(async () => {
    const res = await adminSendTestEmailAction(form.key, testTo);
    setMsg(res.ok ? { tone: "success", text: `Test email queued to ${testTo} - check the email logs for delivery status.` } : { tone: "error", text: res.error || "Failed" });
  });

  const showPreview = () => {
    void previewTemplateHtml(form.key).then((html) => setPreview(html));
  };

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <Card className="p-5">
        <div className="space-y-4">
          <Field label="Subject line" hint="Supports variables like {{customer_name}}.">
            <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </Field>
          <Field label="Heading">
            <Input value={form.heading} onChange={(e) => setForm({ ...form, heading: e.target.value })} />
          </Field>
          <Field label="Body" hint="Blank lines separate paragraphs. Lines starting with '- ' become bullets. **bold** is supported.">
            <Textarea rows={9} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="font-mono text-xs" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Call-to-action text">
              <Input value={form.ctaText} onChange={(e) => setForm({ ...form, ctaText: e.target.value })} />
            </Field>
            <Field label="Call-to-action URL (server-side)">
              <Input value={form.ctaUrl} onChange={(e) => setForm({ ...form, ctaUrl: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={pending}>{pending ? "Saving..." : "Save template"}</Button>
            <Button variant="outline" onClick={showPreview} disabled={pending}>Preview</Button>
            <Button variant="outline" onClick={reset} disabled={pending}>Restore original</Button>
            {form.essential ? (
              <span className="self-center text-xs text-ink-400">Essential emails cannot be disabled</span>
            ) : (
              <Button variant={form.enabled ? "danger" : "primary"} onClick={() => toggle(!form.enabled)} disabled={pending}>
                {form.enabled ? "Disable" : "Enable"}
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">Send a test</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <Input className="w-72" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
          <Button variant="outline" onClick={sendTest} disabled={pending}>Send test email</Button>
        </div>
      </Card>

      {preview && (
        <Card className="p-0">
          <div className="border-b border-ink-100 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-400">Preview (sample variables)</div>
          <iframe
            title="Email preview"
            srcDoc={preview}
            className="h-[720px] w-full"
            style={{ border: 0 }}
          />
        </Card>
      )}
    </div>
  );
}
