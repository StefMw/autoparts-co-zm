import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { RegisterForm } from "./register-form";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ role?: string; ref?: string }> }) {
  const { role, ref } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const towns = await prisma.town.findMany({
    where: { isMajor: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="mx-auto flex max-w-2xl flex-col px-4 py-10">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink-900">Join Zambia&apos;s automotive marketplace</h1>
        <p className="mb-6 mt-1 text-sm text-ink-500">
          Free to register. Sellers start with 3 free listings; upgrade any time from your dashboard.
        </p>
        <RegisterForm towns={towns} defaultRole={role} referral={ref} />
      </Card>
      <p className="mt-6 text-center text-sm text-ink-500">
        Already registered? <a href="/login" className="font-medium text-brand-700 hover:underline">Sign in</a>
      </p>
    </div>
  );
}
