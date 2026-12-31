import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://autoparts.co.zm";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/admin", "/api/", "/login", "/register", "/verify", "/reset-password", "/forgot-password", "/checkout", "/receipt", "/unsubscribe", "/notifications", "/spare-parts?*sort", "/*?*page="],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
