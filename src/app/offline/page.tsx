import Link from "next/link";

export const metadata = {
  title: "Offline - Autoparts.co.zm",
  robots: { index: false, follow: false },
};

// Served by the service worker as the navigation fallback when the network
// is unavailable (spec Part 19: offline fallback page). No sensitive data is
// cached by the SW, so this page is static and safe.
export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-24 text-center">
      <p className="text-4xl font-black text-brand-600">You are offline</p>
      <h1 className="mt-4 text-2xl font-bold text-ink-900">No connection right now</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">
        Autoparts.co.zm needs an internet connection to show live listings and
        quotations. Check your connection and try again — pages you already loaded
        will resume automatically.
      </p>
      <Link href="/" className="btn-primary mt-6">Try again</Link>
    </div>
  );
}
