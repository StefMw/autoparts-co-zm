import Link from "next/link";
import { ButtonLink } from "@/components/ui";

export const metadata = {
  title: "Page not found - Autoparts.co.zm",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-black text-brand-600">404</p>
      <h1 className="mt-4 text-2xl font-bold text-ink-900">This page has driven off</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">
        The page you are looking for may have expired, been sold, or never existed.
        Try searching our spare-parts catalogue or request the part you need - relevant
        suppliers across Zambia will quote for it.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/spare-parts">Browse spare parts</ButtonLink>
        <ButtonLink href="/request-a-part" variant="outline">Request a part</ButtonLink>
        <Link href="/" className="btn-ghost">Go to homepage</Link>
      </div>
    </div>
  );
}
