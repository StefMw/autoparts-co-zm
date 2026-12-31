"use client";

import { useActionState } from "react";
import { updateAccountAction, updatePasswordAction, updateSellerProfileAction, updateYardProfileAction, updateMechanicProfileAction, updateGarageProfileAction, updateFleetProfileAction } from "@/app/actions/business";
import { LogoUpload } from "@/components/forms/logo-upload";
import { Button, Input, Field, Alert, Textarea, Card } from "@/components/ui";
import type { User } from "@prisma/client";

type Profile = Record<string, unknown> & { id: string };

export function ProfileForms({
  user, towns, profile, serviceCats,
}: {
  user: User;
  towns: { id: string; name: string }[];
  profile: Profile | null;
  serviceCats: string[];
}) {
  return (
    <div className="space-y-6">
      <AccountForm user={user} towns={towns} />
      <PasswordForm />
      {user.role === "SELLER" && profile && <SellerForm profile={profile} towns={towns} />}
      {user.role === "BREAKING_YARD" && profile && <YardForm profile={profile} towns={towns} />}
      {user.role === "MECHANIC" && profile && <MechanicForm profile={profile} towns={towns} serviceCats={serviceCats} avatarUrl={user.avatarUrl} />}
      {user.role === "GARAGE" && profile && <GarageForm profile={profile} towns={towns} />}
      {user.role === "FLEET" && profile && <FleetForm profile={profile} towns={towns} avatarUrl={user.avatarUrl} />}
    </div>
  );
}

function AccountForm({ user, towns }: { user: User; towns: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(updateAccountAction, null);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Personal details</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Saved.</Alert></div>}
        <Field label="Full name" required><Input name="name" defaultValue={user.name} required /></Field>
        <Field label="Phone"><Input name="phone" defaultValue={user.phone || ""} placeholder="0961234567" /></Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={user.townId || ""}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="About you"><Input name="about" defaultValue={user.about || ""} /></Field>
        <LogoUpload
          name="avatarUrl"
          initialUrl={user.avatarUrl}
          label="Profile photo"
          hint="shown next to your name in chats, reviews and your dashboard"
          fallbackSrc="/logo-emblem.png?v=5"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save personal details"}</Button></div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAction, null);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Change password</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Password updated.</Alert></div>}
        <Field label="Current password" required><Input name="current" type="password" required /></Field>
        <Field label="New password" required hint="At least 8 characters"><Input name="password" type="password" required minLength={8} /></Field>
        <div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={pending}>{pending ? "Updating…" : "Update password"}</Button></div>
      </form>
    </Card>
  );
}

function SellerForm({ profile, towns }: { profile: Profile; towns: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(updateSellerProfileAction, null);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Business profile</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Business profile saved.</Alert></div>}
        <Field label="Business name" required><Input name="businessName" defaultValue={String(profile.businessName || "")} required /></Field>
        <Field label="Seller type">
          <select name="kind" className="input" defaultValue={String(profile.kind || "SHOP")}>
            <option value="INDIVIDUAL">Individual</option>
            <option value="SHOP">Shop</option>
            <option value="DEALER">Dealer</option>
          </select>
        </Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} defaultValue={String(profile.description || "")} /></Field>
        <Field label="Phone"><Input name="phone" defaultValue={String(profile.phone || "")} /></Field>
        <Field label="WhatsApp"><Input name="whatsapp" defaultValue={String(profile.whatsapp || "")} /></Field>
        <Field label="Website"><Input name="website" defaultValue={String(profile.website || "")} /></Field>
        <Field label="Address"><Input name="addressText" defaultValue={String(profile.addressText || "")} /></Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={String(profile.townId || "")}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Opening hours" hint="e.g. Mon-Sat 08:00-17:00"><Input name="openingHours" defaultValue={String(profile.openingHours || "")} /></Field>
        <LogoUpload
          name="logoUrl"
          initialUrl={String(profile.logoUrl || "")}
          label="Business logo"
          hint="replaces the Autoparts emblem next to your business name everywhere it appears"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save business profile"}</Button></div>
      </form>
    </Card>
  );
}

function YardForm({ profile, towns }: { profile: Profile; towns: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(updateYardProfileAction, null);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Yard profile</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Yard profile saved.</Alert></div>}
        <Field label="Yard name" required><Input name="name" defaultValue={String(profile.name || "")} required /></Field>
        <Field label="Phone"><Input name="phone" defaultValue={String(profile.phone || "")} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} defaultValue={String(profile.description || "")} /></Field>
        <Field label="WhatsApp"><Input name="whatsapp" defaultValue={String(profile.whatsapp || "")} /></Field>
        <Field label="Address"><Input name="addressText" defaultValue={String(profile.addressText || "")} /></Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={String(profile.townId || "")}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Opening hours"><Input name="openingHours" defaultValue={String(profile.openingHours || "")} /></Field>
        <LogoUpload
          name="logoUrl"
          initialUrl={String(profile.logoUrl || "")}
          label="Yard logo"
          hint="replaces the Autoparts emblem next to your yard name everywhere it appears"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save yard profile"}</Button></div>
      </form>
    </Card>
  );
}

function MechanicForm({ profile, towns, serviceCats, avatarUrl }: { profile: Profile; towns: { id: string; name: string }[]; serviceCats: string[]; avatarUrl?: string | null }) {
  const [state, formAction, pending] = useActionState(updateMechanicProfileAction, null);
  const specialties: string[] = safeArr(profile.specialties as string);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Mechanic profile</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Profile saved.</Alert></div>}
        <Field label="Display name" required><Input name="displayName" defaultValue={String(profile.displayName || "")} required /></Field>
        <Field label="Years of experience"><Input name="yearsExperience" type="number" min={0} defaultValue={String(profile.yearsExperience ?? 0)} /></Field>
        <Field label="Bio" className="sm:col-span-2"><Textarea name="bio" rows={3} defaultValue={String(profile.bio || "")} /></Field>
        <Field label="Specialties" className="sm:col-span-2" hint="Ctrl-click to select multiple">
          <select name="specialties" className="input" multiple size={5} defaultValue={specialties}>
            {serviceCats.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Qualifications" className="sm:col-span-2" hint="One per line, e.g. TEVETA Level 3">
          <Textarea name="qualifications" rows={2} defaultValue={(safeArr(profile.qualifications as string)).join("\n")} />
        </Field>
        <Field label="Hourly rate (K)"><Input name="hourlyRate" type="number" min={0} defaultValue={String(profile.hourlyRate ?? "")} /></Field>
        <Field label="Service radius (km)"><Input name="serviceRadiusKm" type="number" min={1} defaultValue={String(profile.serviceRadiusKm ?? 15)} /></Field>
        <Field label="Mobile service" className="sm:col-span-2">
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="mobileService" defaultChecked={!!profile.mobileService} className="h-4 w-4 rounded border-ink-300" /> I can travel to customers
          </label>
        </Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={String(profile.townId || "")}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <LogoUpload
          name="logoUrl"
          initialUrl={avatarUrl}
          label="Profile logo / photo"
          hint="replaces the Autoparts emblem next to your name across the marketplace"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save mechanic profile"}</Button></div>
      </form>
    </Card>
  );
}

function GarageForm({ profile, towns }: { profile: Profile; towns: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(updateGarageProfileAction, null);
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Garage profile</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Garage profile saved.</Alert></div>}
        <Field label="Garage name" required><Input name="name" defaultValue={String(profile.name || "")} required /></Field>
        <Field label="Staff count"><Input name="staffCount" type="number" min={0} defaultValue={String(profile.staffCount ?? "")} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} defaultValue={String(profile.description || "")} /></Field>
        <Field label="Phone"><Input name="phone" defaultValue={String(profile.phone || "")} /></Field>
        <Field label="WhatsApp"><Input name="whatsapp" defaultValue={String(profile.whatsapp || "")} /></Field>
        <Field label="Address"><Input name="addressText" defaultValue={String(profile.addressText || "")} /></Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={String(profile.townId || "")}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Opening hours"><Input name="openingHours" defaultValue={String(profile.openingHours || "")} /></Field>
        <LogoUpload
          name="logoUrl"
          initialUrl={String(profile.logoUrl || "")}
          label="Garage logo"
          hint="replaces the Autoparts emblem next to your garage name everywhere it appears"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save garage profile"}</Button></div>
      </form>
    </Card>
  );
}

function FleetForm({ profile, towns, avatarUrl }: { profile: Profile; towns: { id: string; name: string }[]; avatarUrl?: string | null }) {
  const [state, formAction, pending] = useActionState(updateFleetProfileAction, null);
  const vehicleTypes: string[] = safeArr(profile.vehicleTypes as string);
  const TYPES = ["Sedans & hatchbacks", "LDVs & bakkies", "Trucks & haulage", "Buses", "Mining equipment", "Construction plant", "Agricultural", "Motorcycles", "Trailers"];
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink-900">Company profile</h2>
      <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-2">
        {state?.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
        {state?.ok && <div className="sm:col-span-2"><Alert tone="success">Company profile saved.</Alert></div>}
        <Field label="Company name" required><Input name="companyName" defaultValue={String(profile.companyName || "")} required /></Field>
        <Field label="Industry">
          <select name="industry" className="input" defaultValue={String(profile.industry || "")}>
            <option value="">Select…</option>
            {["Transport & haulage", "Mining & quarrying", "Construction", "Bus & passenger transport", "Logistics & delivery", "Government / NGO", "Agriculture", "Car rental", "Other"].map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </Field>
        <Field label="Fleet size"><Input name="fleetSize" type="number" min={0} defaultValue={String(profile.fleetSize ?? "")} /></Field>
        <Field label="Contact phone"><Input name="contactPhone" defaultValue={String(profile.contactPhone || "")} /></Field>
        <Field label="Address"><Input name="addressText" defaultValue={String(profile.addressText || "")} /></Field>
        <Field label="Town / city">
          <select name="townId" className="input" defaultValue={String(profile.townId || "")}>
            <option value="">Not set</option>
            {towns.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Vehicle types" className="sm:col-span-2" hint="Ctrl-click to select multiple">
          <select name="vehicleTypes" className="input" multiple size={4} defaultValue={vehicleTypes}>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <LogoUpload
          name="logoUrl"
          initialUrl={avatarUrl}
          label="Company logo"
          hint="shown next to your company name on requests and your dashboard"
        />
        <div className="sm:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save company profile"}</Button></div>
      </form>
    </Card>
  );
}

function safeArr(json: unknown): string[] {
  if (typeof json !== "string") return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
