/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // NOTE: `output: "standalone"` is intentionally NOT set — Next 15.5's
  // standalone manifest breaks on this route-group layout
  // ("no direct app page entry found"). Deploy with `npm ci && npm run
  // build && npm start` behind Nginx (see docs/deployment.md).
  poweredByHeader: false,
  compress: true,
  // Hide the Next.js dev-tools badge (it overlaps the mobile bottom tab bar
  // when previewing on a phone-sized viewport).
  devIndicators: false,
  // The sandbox preview gateway forwards requests with a different Host than
  // the browser Origin. Without an allow-list, Next.js treats every
  // Server Action POST from the preview as CSRF and aborts it with
  // "Invalid Server Actions request."
  allowedDevOrigins: ["*.space-z.ai"],
  images: {
    // Remote patterns ready for object storage / CDN in production
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
      allowedOrigins: [
        "autoparts.co.zm",
        "www.autoparts.co.zm",
        "*.space-z.ai",
        "localhost:3000",
        "127.0.0.1:3000",
        "localhost",
        "127.0.0.1",
      ],
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/splash/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
      {
        // Seeded listing photos (referenced by DB records, filenames never change)
        source: "/demo/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
      {
        // User uploads use unique timestamped filenames, so long caching is safe
        source: "/uploads/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" },
        ],
      },
      {
        // Root brand assets referenced by metadata / social cards / PDF receipts.
        // Always revalidated so a logo refresh is picked up immediately
        // instead of serving a stale cached copy for a day.
        source: "/:file(og-cover.jpg|placeholder-part.png|logo.png|logo-white.png|favicon.ico|logo-emblem.png|logo-emblem-white.png)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
