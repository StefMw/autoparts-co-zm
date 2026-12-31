"use client";

import { useActionState, useState } from "react";
import { applyVerificationAction } from "@/app/actions/billing";
import { ImageUploader } from "@/components/site/image-uploader";
import { Button, Input, Field, Alert } from "@/components/ui";

const BADGES: Record<string, { value: string; label: string }[]> = {
  SELLER: [{ value: "VERIFIED_SELLER", label: "Verified Seller" }],
  BREAKING_YARD: [{ value: "VERIFIED_BREAKING_YARD", label: "Verified Breaking Yard" }],
  MECHANIC: [{ value: "VERIFIED_MECHANIC", label: "Verified Mechanic" }],
  GARAGE: [{ value: "VERIFIED_GARAGE", label: "Verified Garage" }],
};

export function VerificationForm({ role }: { role: string }) {
  const [state, formAction, pending] = useActionState(applyVerificationAction, null);
  const badge = BADGES[role]?.[0] || BADGES.SELLER[0];

  if (state?.ok) {
    return <Alert tone="success">Application submitted. Our verification team reviews within 2-3 business days and will message you with the outcome.</Alert>;
  }

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="badgeType" value={badge.value} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Registered business name" required>
          <Input name="businessName" required placeholder="As registered with PACRA (or trading name)" />
        </Field>
        <Field label="Registration number" hint="PACRA certificate number, if available">
          <Input name="regNumber" />
        </Field>
        <Field label="TPIN" hint="ZRA tax number, if available">
          <Input name="tpin" />
        </Field>
        <Field label="NRC number" hint="Owner / authorised person">
          <Input name="nrcNumber" />
        </Field>
      </div>
      <Field label="Business address" required>
        <Input name="addressText" required placeholder="Plot, street, area, town" />
      </Field>
      <div>
        <p className="label">Supporting documents <span className="text-red-500">*</span></p>
        <ImageUploader name="documents" max={6} />
        <p className="mt-1 text-xs text-ink-400">Upload the registration certificate, NRC (both sides), TPIN certificate, and photos of your premises.</p>
      </div>
      <Button type="submit" size="lg" disabled={pending}>{pending ? "Submitting…" : "Submit application"}</Button>
    </form>
  );
}
