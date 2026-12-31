// Canonical site URL helpers — every outbound link, email, OG tag and
// payment callback should derive from NEXT_PUBLIC_SITE_URL.
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function siteHost(): string {
  try {
    return new URL(siteUrl()).host;
  } catch {
    return "autoparts.co.zm";
  }
}
