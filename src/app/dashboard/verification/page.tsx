import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, StatusBadge, Badge } from "@/components/ui";
import { applyVerificationAction } from "@/app/actions/billing";
import { VerificationForm } from "./verification-form";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Business verification" };

export default async function VerificationPage() {
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"].includes(user.role)) {
    return <EmptyState title="Business account required" />;
  }

  const [applications, fee, feeRequired] = await Promise.all([
    prisma.businessVerification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.platformSetting.findUnique({ where: { key: "verification.fee" } }),
    prisma.platformSetting.findUnique({ where: { key: "verification.fee_required" } }),
  ]);

  const isVerified =
    user.sellerProfile?.isVerified || user.yardProfile?.isVerified || user.mechanicProfile?.isVerified || user.garageProfile?.isVerified;

  const badgeLabel = user.role === "SELLER" ? "Verified Seller" : user.role === "BREAKING_YARD" ? "Verified Breaking Yard" : user.role === "MECHANIC" ? "Verified Mechanic" : "Verified Garage";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Business verification</h1>
        <p className="text-sm text-ink-500">
          The verified badge signals to buyers that our team reviewed your documents. Verification is never automatic -
          payment of the fee (where applicable) does not influence the decision.
        </p>
      </div>

      {isVerified && (
        <Card className="flex items-center gap-3 p-5">
          <ShieldCheck size={22} className="text-blue-600" />
          <div>
            <Badge tone="blue">{badgeLabel}</Badge>
            <p className="mt-1 text-sm text-ink-500">Your business is verified. Thank you for keeping your documents up to date.</p>
          </div>
        </Card>
      )}

      {!isVerified && !applications.some((a) => a.status === "PENDING") && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-ink-900">Submit an application</h2>
          <p className="mt-1 text-sm text-ink-500">
            {feeRequired?.value === "true" ? `Application fee: K${fee?.value ?? "100"} (submitted with your application, verified before review).` : "Applications are reviewed within 2-3 business days."}
          </p>
          <div className="mt-4"><VerificationForm role={user.role} /></div>
        </Card>
      )}

      {applications.map((a) => (
        <Card key={a.id} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-ink-900">{a.businessName}</p>
              <p className="text-xs text-ink-400">
                {a.badgeType.replace("_", " ").toLowerCase()} badge · applied {a.createdAt.toDateString()}
                {a.regNumber ? ` · reg ${a.regNumber}` : ""}
              </p>
            </div>
            <StatusBadge status={a.status} />
          </div>
          {a.adminNote && <p className="mt-2 rounded bg-ink-50 p-2 text-sm text-ink-600">Reviewer note: {a.adminNote}</p>}
          {a.adminNote && a.status === "PENDING" && <p className="mt-2 text-sm text-amber-700">The team needs more information - see the note above, then contact support.</p>}
        </Card>
      ))}

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">What we check</h2>
        <ul className="mt-2 space-y-1.5 text-sm text-ink-600">
          <li>· Business registration certificate (PACRA) where applicable</li>
          <li>· NRC of the owner / authorised person</li>
          <li>· ZRA TPIN where applicable</li>
          <li>· Physical business address and photos of premises</li>
          <li>· Consistency with your public profile details</li>
        </ul>
      </Card>
    </div>
  );
}
