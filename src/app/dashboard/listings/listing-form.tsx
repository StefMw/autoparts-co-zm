"use client";

import { useActionState, useMemo, useState, useEffect, useRef } from "react";
import { createListingAction, updateListingAction } from "@/app/actions/listings";
import { ImageUploader } from "@/components/site/image-uploader";
import { Button, Input, Field, Alert, Textarea } from "@/components/ui";
import { useRouter } from "next/navigation";

interface Opt { id: string; name: string }

export interface ListingFormValues {
  id?: string;
  title?: string;
  description?: string;
  price?: number;
  priceType?: string;
  condition?: string;
  partOrigin?: string;
  brand?: string | null;
  partNumber?: string | null;
  oemNumber?: string | null;
  altPartNumbers?: string | null;
  stockQty?: number;
  deliveryAvailable?: boolean;
  collectionAvailable?: boolean;
  deliveryNote?: string | null;
  categoryId?: string | null;
  parentCategoryId?: string | null;
  makeId?: string | null;
  modelId?: string | null;
  engineId?: string | null;
  yearFrom?: number | null;
  yearTo?: number | null;
  townId?: string | null;
  areaText?: string | null;
  images?: { url: string }[];
}

/**
 * AI listing assistant (spec Part 17.3): heuristic quality checks + keyword
 * suggestions computed live from the form content. Everything is advisory —
 * the seller always reviews and confirms before publishing.
 */
function ListingQualityAssistant({ get, isYard }: { get: () => { title: string; description: string; oemNumber: string; partNumber: string; price: string; images: number }; isYard?: boolean }) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<{ score: number; tips: string[] } | null>(null);

  function analyse() {
    const v = get();
    const tips: string[] = [];
    let score = 0;
    const titleLower = v.title.toLowerCase();
    if (v.title.length >= 30) { score += 2; } else { tips.push("Longer titles get found more — include the part name, vehicle make, model and year."); }
    if (/\b(19|20)\d{2}\b/.test(titleLower)) { score += 1; } else { tips.push("Add the vehicle year to the title (buyers search by year)."); }
    if (!isYard && (v.oemNumber || v.partNumber)) { score += 2; } else if (!isYard) { tips.push("Add the part or OEM number — it is the #1 filter for serious buyers."); }
    if (v.description.length >= 150) { score += 2; } else { tips.push("Describe condition, compatibility and defects in more detail (150+ characters ranks better)."); }
    if (v.images >= 3) { score += 2; } else { tips.push("Upload 3+ photos — listings with multiple photos get noticeably more enquiries."); }
    if (v.price && parseFloat(v.price) > 0) { score += 1; } else { tips.push("Set a competitive price in Kwacha."); }
    setOpen(true);
    setSnapshot({ score: Math.round((score / 9) * 100), tips });
  }

  return (
    <>
      <button type="button" onClick={analyse} className="text-xs font-medium text-brand-700 underline">
        Check listing quality
      </button>
      {open && snapshot && (
        <div className="rounded-lg border border-brand-200 bg-brand-50/60 p-3 text-sm">
          <p className="font-semibold text-brand-800">Listing quality: {snapshot.score}%</p>
          {snapshot.tips.length === 0 ? (
            <p className="mt-1 text-ink-600">Great listing — it covers the essentials buyers search for. Review everything once more before publishing.</p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-600">
              {snapshot.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          )}
          <p className="mt-1.5 text-xs text-ink-400">Suggestions are advisory — you decide what to publish.</p>
        </div>
      )}
    </>
  );
}

export function ListingForm({
  categories,
  makes,
  towns,
  initial,
  isYard,
}: {
  categories: { id: string; name: string; parentId: string | null }[];
  makes: { id: string; name: string; models: { id: string; name: string; engines: Opt[] }[] }[];
  towns: Opt[];
  initial?: ListingFormValues;
  isYard?: boolean;
}) {
  const isEdit = !!initial?.id;
  const [state, formAction, pending] = useActionState(isEdit ? updateListingAction : createListingAction, null);
  const router = useRouter();

  const [parentCat, setParentCat] = useState(initial?.parentCategoryId || "");
  const formRef = useRef<HTMLFormElement>(null);
  const [makeId, setMakeId] = useState(initial?.makeId || "");
  const [modelId, setModelId] = useState(initial?.modelId || "");

  const parents = useMemo(() => categories.filter((c) => !c.parentId), [categories]);
  const subcats = useMemo(() => categories.filter((c) => c.parentId === parentCat), [categories, parentCat]);
  const models = useMemo(() => makes.find((m) => m.id === makeId)?.models || [], [makeId, makes]);
  const engines = useMemo(() => models.find((m) => m.id === modelId)?.engines || [], [modelId, models]);

  useEffect(() => {
    if (state?.ok) {
      router.push("/dashboard/listings");
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={formAction} className="space-y-6">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {initial?.id && <input type="hidden" name="productId" value={initial.id} />}

      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-ink-900">What are you selling?</h2>
        <div className="space-y-4">
          <Field label="Ad title" required hint="e.g. Toyota Hilux 2016 front bumper - used, good condition">
            <Input name="title" defaultValue={initial?.title} required minLength={8} maxLength={120} />
            <div className="mt-1">
              <ListingQualityAssistant
                get={() => ({
                  title: String(formRef.current?.elements.namedItem("title") && (formRef.current.elements.namedItem("title") as HTMLInputElement).value || ""),
                  description: String(formRef.current?.elements.namedItem("description") && (formRef.current.elements.namedItem("description") as HTMLTextAreaElement).value || ""),
                  oemNumber: String(formRef.current?.elements.namedItem("oemNumber") && (formRef.current.elements.namedItem("oemNumber") as HTMLInputElement).value || ""),
                  partNumber: String(formRef.current?.elements.namedItem("partNumber") && (formRef.current.elements.namedItem("partNumber") as HTMLInputElement).value || ""),
                  price: String(formRef.current?.elements.namedItem("price") && (formRef.current.elements.namedItem("price") as HTMLInputElement).value || ""),
                  images: Array.from(formRef.current?.querySelectorAll('input[name="images"]') || []).length,
                })}
                isYard={isYard}
              />
            </div>
          </Field>
          <Field label="Description" required hint="Condition, what's included, why you're selling, any defects.">
            <Textarea name="description" rows={5} defaultValue={initial?.description} required minLength={20} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Category" required>
              <select
                name="parentCategoryTmp"
                className="input"
                value={parentCat}
                onChange={(e) => setParentCat(e.target.value)}
                required
              >
                <option value="" disabled>Select category…</option>
                {parents.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Subcategory">
              {parentCat ? (
                <select name="categoryId" className="input" defaultValue={initial?.categoryId || ""}>
                  <option value="">Top level (no subcategory)</option>
                  {subcats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              ) : (
                <select className="input" disabled><option>{initial?.categoryId ? "Keeping existing subcategory" : "Select category first"}</option></select>
              )}
            </Field>
            <Field label="Price (K)" required>
              <Input name="price" type="number" min={1} step="0.01" defaultValue={initial?.price} required />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price type">
              <select name="priceType" className="input" defaultValue={initial?.priceType || "NEGOTIABLE"}>
                <option value="FIXED">Fixed price</option>
                <option value="NEGOTIABLE">Negotiable</option>
                <option value="OFFER">Open to offers</option>
              </select>
            </Field>
            <Field label="Condition" required>
              <select name="condition" className="input" defaultValue={initial?.condition || "USED"} required>
                <option value="BRAND_NEW">Brand new</option>
                <option value="USED">Used</option>
                <option value="REFURBISHED">Refurbished</option>
                <option value="RECONDITIONED">Reconditioned</option>
                <option value="DAMAGED_PARTS">Damaged / for parts</option>
              </select>
            </Field>
            <Field label="Origin">
              <select name="partOrigin" className="input" defaultValue={initial?.partOrigin || "EITHER"}>
                <option value="GENUINE_OEM">Genuine OEM</option>
                <option value="AFTERMARKET">Aftermarket</option>
                <option value="EITHER">Genuine or aftermarket</option>
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Brand"><Input name="brand" defaultValue={initial?.brand || ""} placeholder="e.g. Bosch, Toyota" /></Field>
            <Field label="Part number"><Input name="partNumber" defaultValue={initial?.partNumber || ""} placeholder="e.g. 04465-0K290" /></Field>
            <Field label="OEM number"><Input name="oemNumber" defaultValue={initial?.oemNumber || ""} /></Field>
            <Field label="Alt. part numbers"><Input name="altPartNumbers" defaultValue={initial?.altPartNumbers || ""} placeholder="comma separated" /></Field>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-ink-900">Vehicle compatibility</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Make">
            <select name="makeId" className="input" value={makeId} onChange={(e) => { setMakeId(e.target.value); setModelId(""); }}>
              <option value="">Universal / multiple</option>
              {makes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Model">
            <select name="modelId" className="input" value={modelId} onChange={(e) => setModelId(e.target.value)} disabled={!makeId}>
              <option value="">{makeId ? "All models" : "-"}</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Engine">
            <select name="engineId" className="input" defaultValue={initial?.engineId || ""} disabled={!modelId}>
              <option value="">All engines</option>
              {engines.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Year from" hint="Leave empty if universal">
            <Input name="yearFrom" type="number" min={1950} max={2030} defaultValue={initial?.yearFrom ?? ""} />
          </Field>
          <Field label="Year to">
            <Input name="yearTo" type="number" min={1950} max={2030} defaultValue={initial?.yearTo ?? ""} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-ink-400">
          Buyers filter by make, model, year and engine. Always confirm fitment with the part/OEM number - do not
          claim universal compatibility unless the part genuinely fits all variants.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-ink-900">Photos &amp; stock</h2>
        <ImageUploader initial={initial?.images?.map((i) => i.url) || []} />
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Stock quantity" required>
            <Input name="stockQty" type="number" min={1} defaultValue={initial?.stockQty || 1} required />
          </Field>
          <Field label="Collection available">
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" name="collectionAvailable" defaultChecked={initial?.collectionAvailable !== false} className="h-4 w-4 rounded border-ink-300" /> Buyers can collect
            </label>
          </Field>
          <Field label="Delivery available">
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" name="deliveryAvailable" defaultChecked={initial?.deliveryAvailable} className="h-4 w-4 rounded border-ink-300" /> We can deliver
            </label>
          </Field>
        </div>
        <Field label="Delivery note" hint="Where you deliver and typical cost">
          <Input name="deliveryNote" defaultValue={initial?.deliveryNote || ""} placeholder="e.g. Lusaka K100, Copperbelt K250 by bus courier" />
        </Field>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-semibold text-ink-900">Location</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Town / city" required>
            <select name="townId" className="input" defaultValue={initial?.townId || ""} required>
              <option value="" disabled>Select town…</option>
              {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Area / township" hint="Optional">
            <Input name="areaText" defaultValue={initial?.areaText || ""} />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : isEdit ? "Save changes" : "Publish listing"}
        </Button>
        <button type="button" onClick={() => router.back()} className="btn-outline btn-lg">Cancel</button>
      </div>
      <p className="text-xs text-ink-400">
        Listings run 30 days. You can pause, mark as sold or renew any time. Prohibited items are removed without refund.
      </p>
    </form>
  );
}
