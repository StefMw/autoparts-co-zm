import { getCurrentUser, allUserRoles } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, Badge, ButtonLink } from "@/components/ui";
import { ProfileForms } from "./profile-forms";
import { EmailPrefsForm } from "./email-prefs-form";
import { RolesCard } from "./roles-card";
import { getOrCreatePrefs } from "@/lib/email/prefs";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [towns, profile] = await Promise.all([
    prisma.town.findMany({ where: { isMajor: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    user.role === "SELLER" ? prisma.sellerProfile.findUnique({ where: { userId: user.id } })
      : user.role === "BREAKING_YARD" ? prisma.breakingYardProfile.findUnique({ where: { userId: user.id } })
      : user.role === "MECHANIC" ? prisma.mechanicProfile.findUnique({ where: { userId: user.id } })
      : user.role === "GARAGE" ? prisma.garageProfile.findUnique({ where: { userId: user.id } })
      : user.role === "FLEET" ? prisma.fleetProfile.findUnique({ where: { userId: user.id } })
      : null,
  ]);

  const serviceCats = ["Engine repair", "Gearbox repair", "Brake repairs", "Suspension repairs", "Electrical repairs", "Computer diagnostics", "Vehicle servicing", "Oil changes", "Air-conditioning repairs", "Clutch replacement", "Tyre replacement", "Wheel alignment", "Panel beating", "Spray painting", "Towing", "Battery replacement", "Pre-purchase inspection", "Roadside assistance"];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-ink-900">Settings</h1>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Business roles</h2>
        <RolesCard activeRole={user.role} heldRoles={allUserRoles(user)} />
      </Card>

      <ProfileForms user={user as never} towns={towns} profile={profile as never} serviceCats={serviceCats} />

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Email preferences</h2>
        <p className="mb-4 mt-1 text-sm text-ink-500">Choose which emails you receive. Marketing and transactional emails are managed separately.</p>
        <EmailPrefsForm prefs={await getPrefsSafe(user.id)} />
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">Account</h2>
        <div className="mt-2 grid gap-2 text-sm text-ink-600 sm:grid-cols-2">
          <p>Email: <b>{user.email}</b> {user.emailVerified ? <Badge tone="green">verified</Badge> : <Badge tone="amber">unverified</Badge>}</p>
          <p>Phone: <b>{user.phone || "not set"}</b> {user.phoneVerified ? <Badge tone="green">verified</Badge> : null}</p>
          <p>Account type: <b className="capitalize">{user.role.replace("_", " ").toLowerCase()}</b></p>
          <p>Member since: <b>{user.createdAt.toDateString()}</b></p>
          {user.referralCode && (
            <p className="sm:col-span-2">Your referral link: <code className="rounded bg-ink-100 px-1.5 py-0.5 text-xs">/register?ref={user.referralCode}</code> — friends who register get tracked to your account.</p>
          )}
        </div>
        {user.role === "ADMIN" && (
          <ButtonLink href="/admin" variant="outline" className="mt-3" size="sm">Open admin panel</ButtonLink>
        )}
      </Card>
    </div>
  );
}

async function getPrefsSafe(userId: string): Promise<Record<string, boolean>> {
  return (await getOrCreatePrefs(userId)) as unknown as Record<string, boolean>;
}
