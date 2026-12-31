"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminSaveCmsPageAction, adminSaveArticleAction, adminToggleHomeSectionAction } from "../actions";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";
import { useState } from "react";

export function CmsEditor({ page }: { page: { id: string; slug: string; title: string; body: string } }) {
  const [state, formAction, pending] = useActionState(adminSaveCmsPageAction, null);
  return (
    <form action={formAction} className="rounded-lg border border-ink-100 p-4">
      <input type="hidden" name="pageId" value={page.id} />
      <input type="hidden" name="slug" value={page.slug} />
      <p className="mb-2 text-xs text-ink-400">/p/{page.slug}</p>
      {state?.ok && <Alert tone="success">Saved. Changes are live.</Alert>}
      <Field label="Title" className="mt-2"><Input name="title" defaultValue={page.title} /></Field>
      <Field label="Body" className="mt-2" hint="Blank line = new paragraph">
        <Textarea name="body" rows={6} defaultValue={page.body} />
      </Field>
      <div className="mt-3 flex items-center justify-between">
        <a href={`/p/${page.slug}`} className="text-xs text-brand-700 underline" target="_blank" rel="noreferrer">view page</a>
        <Button size="sm" type="submit" disabled={pending}>{pending ? "Saving…" : "Save page"}</Button>
      </div>
    </form>
  );
}

export function ArticleEditor() {
  const [state, formAction, pending] = useActionState(adminSaveArticleAction, null);
  return (
    <form action={formAction} className="rounded-lg border border-dashed border-ink-300 p-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">Article saved.</Alert>}
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <Field label="Title" required><Input name="title" required /></Field>
        <Field label="Slug" required><Input name="slug" required pattern="[a-z0-9-]+" placeholder="e.g. brake-care-guide" /></Field>
        <Field label="Status">
          <select name="status" className="input" defaultValue="DRAFT">
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
          </select>
        </Field>
        <Field label="Excerpt" className="sm:col-span-3"><Input name="excerpt" /></Field>
        <Field label="Body" className="sm:col-span-3"><Textarea name="body" rows={4} required /></Field>
      </div>
      <div className="mt-3"><Button size="sm" type="submit" disabled={pending}>{pending ? "Saving…" : "Create article"}</Button></div>
    </form>
  );
}

export function SectionToggle({ section }: { section: { id: string; title: string; enabled: boolean } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [enabled, setEnabled] = useState(section.enabled);
  return (
    <button
      type="button"
      onClick={() => start(async () => { setEnabled(!enabled); await adminToggleHomeSectionAction(section.id, !enabled); router.refresh(); })}
      className={`flex items-center justify-between rounded-lg border p-3 text-left text-sm font-medium transition ${enabled ? "border-brand-600 bg-brand-50 text-brand-800" : "border-ink-200 bg-white text-ink-400"}`}
      disabled={pending}
      aria-pressed={enabled}
    >
      {section.title}
      <span className={`chip ${enabled ? "bg-green-100 text-green-800" : "bg-ink-100 text-ink-500"}`}>{enabled ? "shown" : "hidden"}</span>
    </button>
  );
}
