import { prisma } from "@/lib/db";
import { Card } from "@/components/ui";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Platform setup", robots: { index: false } };

// The page must reflect the LIVE database (super-admin exists or not) -
// never a snapshot baked in at build time.
export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN", adminRole: "SUPER_ADMIN" } });

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Card className="p-6">
        <h1 className="text-2xl font-bold text-ink-900">Platform setup</h1>
        {existing ? (
          <div className="mt-3 space-y-3 text-sm text-ink-600">
            <p>A super-administrator already exists ({existing.email}). Setup is complete.</p>
            <a href="/admin" className="btn-primary">Go to admin panel</a>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-500">
              Create the first super-administrator. This page only works while <code className="rounded bg-ink-100 px-1">SETUP_TOKEN</code> is set in
              the environment and no super-admin exists yet. Remove <code className="rounded bg-ink-100 px-1">SETUP_TOKEN</code> from production
              environment variables after setup.
            </p>
            <div className="mt-5"><SetupForm /></div>
          </>
        )}
      </Card>
    </div>
  );
}
