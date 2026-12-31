"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { registerAction } from "@/app/actions/auth";
import { Button, Input, Field, Alert } from "@/components/ui";
import type { Town } from "@prisma/client";

const ROLES = [
  { value: "BUYER", label: "Buyer", desc: "Find parts, save favourites, request quotations and book mechanics." },
  { value: "SELLER", label: "Spare-parts seller", desc: "Shops, dealers and individuals selling parts. Start free with 3 listings." },
  { value: "BREAKING_YARD", label: "Breaking yard", desc: "List donor vehicles and track every dismantled component." },
  { value: "MECHANIC", label: "Mechanic", desc: "Professional profile, bookings and leads - mobile mechanics welcome." },
  { value: "GARAGE", label: "Garage / workshop", desc: "Workshop profile, services catalogue and booking calendar." },
  { value: "FLEET", label: "Fleet / company", desc: "Transport, mining, logistics companies: bulk parts & maintenance requests." },
];

export function RegisterForm({ towns, defaultRole, referral }: { towns: Pick<Town, "id" | "name">[]; defaultRole?: string; referral?: string }) {
  const [state, formAction, pending] = useActionState(registerAction, null);
  const [role, setRole] = useState(defaultRole && ROLES.some((r) => r.value === defaultRole) ? defaultRole : "BUYER");
  const business = role !== "BUYER";

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="ref" value={referral || ""} />

      <div>
        <label className="label">Account type <span className="text-red-500">*</span></label>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map((r) => (
            <button
              type="button"
              key={r.value}
              onClick={() => setRole(r.value)}
              className={`rounded-lg border p-3 text-left transition ${role === r.value ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-ink-200 bg-white hover:border-ink-300"}`}
              aria-pressed={role === r.value}
            >
              <span className="text-sm font-semibold text-ink-900">{r.label}</span>
              <span className="mt-0.5 block text-xs leading-snug text-ink-500">{r.desc}</span>
            </button>
          ))}
        </div>
        <input type="hidden" name="role" value={role} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={business ? "Contact person" : "Full name"} required>
          <Input name="name" autoComplete="name" placeholder="John Banda" required />
        </Field>
        {business && (
          <Field label={role === "FLEET" ? "Company name" : "Business / profile name"} required>
            <Input name="businessName" placeholder={role === "BREAKING_YARD" ? "e.g. Chipata Auto Dismantlers" : "e.g. ABC Motors Ltd"} required />
          </Field>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" required>
          <Input name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field label="Phone (optional)" hint="Zambian number, e.g. 0961234567">
          <Input name="phone" type="tel" autoComplete="tel" placeholder="0961234567" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town / city" hint="Helps buyers and customers find you">
          <select name="townId" className="input" defaultValue="">
            <option value="">Select a town…</option>
            {towns.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Password" required hint="At least 8 characters">
          <Input name="password" type="password" autoComplete="new-password" placeholder="Create a password" required minLength={8} />
        </Field>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create my account"}
      </Button>
      <p className="text-center text-xs leading-relaxed text-ink-400">
        By registering you agree to our <Link href="/p/terms" className="underline hover:text-ink-600">Terms</Link> and{" "}
        <Link href="/p/privacy" className="underline hover:text-ink-600">Privacy Policy</Link>. Business accounts can apply
        for verification after registration.
      </p>
    </form>
  );
}
