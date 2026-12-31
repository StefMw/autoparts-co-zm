import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSessionPayload } from "@/lib/auth";
import { siteUrl } from "@/lib/site";
import { Header } from "@/components/site/header";
import { Footer } from "@/components/site/footer";
import { BottomNav } from "@/components/site/bottom-nav";
import { InstallPrompt } from "@/components/site/install-prompt";

const SITE = process.env.NEXT_PUBLIC_SITE_NAME || "Autoparts.co.zm";
const BASE = siteUrl();

function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE,
    url: BASE,
    logo: `${BASE}/icons/icon-512.png?v=5`,
    sameAs: [],
    contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", areaServed: "ZM", availableLanguage: ["en"] }],
  };
}

function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE,
    url: BASE,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${BASE}/spare-parts?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://autoparts.co.zm"),
  title: {
    default: `${SITE} - Zambia's Automotive Marketplace: Spare Parts, Breaking Yards & Mechanics`,
    template: `%s | ${SITE}`,
  },
  description:
    "Buy and sell genuine and aftermarket spare parts, find breaking yards, book trusted mechanics and garages across Zambia. One request, many quotations.",
  keywords: ["Zambia spare parts", "breaking yards Zambia", "mechanics Lusaka", "car parts Zambia", "autoparts zambia"],
  openGraph: {
    type: "website",
    siteName: SITE,
    title: `${SITE} - Zambia's Automotive Marketplace`,
    description: "Spare parts, breaking yards, mechanics and garages across Zambia.",
    images: ["/og-cover.jpg?v=5"],
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico?v=5", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icons/icon-192.png?v=5", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=5", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png?v=5",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Autoparts",
  },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const IOS_SPLASHES = [
  { media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)", href: "/splash/splash-1290x2796.png?v=5" },
  { media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)", href: "/splash/splash-1179x2556.png?v=5" },
  { media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)", href: "/splash/splash-1170x2532.png?v=5" },
  { media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)", href: "/splash/splash-828x1792.png?v=5" },
  { media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)", href: "/splash/splash-750x1334.png?v=5" },
  { media: "(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)", href: "/splash/splash-2048x2732.png?v=5" },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionPayload();
  return (
    <html lang="en">
      <head />
      <body
        suppressHydrationWarning
        data-session={session ? session.role : ""}
      >
        {IOS_SPLASHES.map((s) => (
          <link key={s.href} rel="apple-touch-startup-image" media={s.media} href={s.href} />
        ))}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd()) }} />
        <Header />
        <main className="min-h-[60vh]">{children}</main>
        <Footer />
        <BottomNav loggedIn={Boolean(session)} />
        <InstallPrompt />
        <script
          // Production only: in dev a service worker serving cached /_next/static
          // chunks breaks HMR and styles after every rebuild (stale chunk hashes).
          // The dev branch instead self-heals: unregister + purge old caches so
          // browsers poisoned by a previous prod build recover automatically.
          dangerouslySetInnerHTML={{
            __html:
              process.env.NODE_ENV === "production"
                ? `if('serviceWorker' in navigator && !/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`
                : `if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})}).catch(function(){});}if(window.caches&&caches.keys){caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k)})}).catch(function(){})}`,
          }}
        />
      </body>
    </html>
  );
}
