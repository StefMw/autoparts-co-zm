import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { Card } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(next && next.startsWith("/") ? next : "/dashboard");

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink-900">Welcome back</h1>
        <p className="mb-6 mt-1 text-sm text-ink-500">Sign in to manage your listings, enquiries, bookings and subscriptions.</p>
        <LoginForm next={next} />
      </Card>
      <p className="mt-6 text-center text-sm text-ink-500">
        New to Autoparts.co.zm? <Link href="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link>
      </p>
    </div>
  );
}
