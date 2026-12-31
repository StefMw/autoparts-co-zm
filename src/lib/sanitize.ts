// Server-side HTML sanitiser for advertiser-supplied rich snippets.
// Advertisers may submit styled HTML for their banners, but scripts, event
// handlers, iframes/objects and javascript: URLs are stripped before the
// markup is ever stored or rendered (spec Part 21 — output sanitisation).

const BLOCKED_TAGS = /<\s*\/?\s*(script|iframe|object|embed|form|link|meta|base)[^>]*>/gi;
const BLOCKED_ON_ATTRS = /\son[a-z]+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi;
const BLOCKED_JS_URLS = /(href|src|action)\s*=\s*("|\')?\s*(javascript|data|vbscript):[^"\'>\s]*(\"|\')?/gi;

export function sanitizeAdHtml(html: string): string {
  return String(html || "")
    .replace(BLOCKED_TAGS, "")
    .replace(BLOCKED_ON_ATTRS, "")
    .replace(BLOCKED_JS_URLS, "")
    .slice(0, 20_000);
}
