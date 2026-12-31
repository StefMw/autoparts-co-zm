// Template rendering: variable substitution with HTML escaping.
// EVERY user-controlled value passes through escapeHtml; URLs are
// attribute-escaped. The only values that bypass escaping are
// internally-generated URLs built server-side from ids.
import "server-only";
import type { RenderedEmail, TemplateDef } from "./types";
import { wrapBrandedEmail } from "./layout";

export function escapeHtml(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function interpolate(text: string, vars: Record<string, unknown>): string {
  return text.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key: string) => {
    const v = vars[key];
    return v === undefined || v === null ? "" : String(v);
  });
}

function inlineFormat(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br />");
}

/** Body text (already interpolated) -> safe HTML blocks. */
function bodyToHtml(body: string): string {
  const blocks = body.trim().split(/\n\s*\n/);
  return blocks
    .map((block) => {
      const lines = block.split("\n").filter((l) => l.trim().length > 0);
      if (lines.length > 0 && lines.every((l) => l.trim().startsWith("- "))) {
        return `<ul style="margin:0 0 16px;padding:0 0 0 20px;">${lines
          .map((l) => `<li style="margin:0 0 6px;">${inlineFormat(l.trim().slice(2))}</li>`)
          .join("")}</ul>`;
      }
      return `<p style="margin:0 0 16px;">${inlineFormat(block.trim())}</p>`;
    })
    .join("");
}

export function renderTemplate(def: TemplateDef, rawVars: Record<string, unknown>): RenderedEmail {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawVars)) {
    vars[k] = escapeHtml(v);
  }
  const subject = interpolate(def.subject, vars);
  const heading = interpolate(def.heading, vars);
  const bodyHtml = bodyToHtml(interpolate(def.body, vars));
  const ctaText = def.ctaText ? interpolate(def.ctaText, vars) : null;
  const ctaUrl = def.ctaUrl ? interpolate(def.ctaUrl, vars) : null;

  return {
    subject,
    html: wrapBrandedEmail({ heading, bodyHtml, ctaText, ctaUrl, vars, templateKey: def.key, category: def.category }),
    text: toPlainText(def, vars, ctaText, ctaUrl),
  };
}

function toPlainText(def: TemplateDef, vars: Record<string, string>, ctaText: string | null, ctaUrl: string | null): string {
  const lines: string[] = [interpolate(def.heading, vars), ""];
  lines.push(
    interpolate(def.body, vars)
      .replace(/\*\*(.+?)\*\*/g, "$1")
  );
  if (ctaText && ctaUrl) lines.push("", `${ctaText}: ${ctaUrl}`);
  lines.push("", "--", "Autoparts.co.zm - Zambia's automotive marketplace", `Support: ${vars.support_email || "support@autoparts.co.zm"}`);
  if (def.category !== "ACCOUNT" && def.category !== "BILLING" && def.category !== "ADMIN" && vars.unsubscribe_url) {
    lines.push(`Unsubscribe from marketing emails: ${vars.unsubscribe_url}`);
  }
  return lines.join("\n");
}

export function renderRawHtml(heading: string, bodyHtml: string, opts?: { ctaText?: string; ctaUrl?: string; fields?: [string, string][]; preheader?: string }): string {
  return wrapBrandedEmail({ heading, bodyHtml, ctaText: opts?.ctaText, ctaUrl: opts?.ctaUrl, fields: opts?.fields, vars: {}, templateKey: "raw", category: "TRANSACTIONAL", preheader: opts?.preheader });
}

export interface LayoutInput {
  heading: string;
  bodyHtml: string;
  ctaText?: string | null;
  ctaUrl?: string | null;
  fields?: [string, string][];
  vars: Record<string, string>;
  templateKey: string;
  category: string;
  preheader?: string;
}
