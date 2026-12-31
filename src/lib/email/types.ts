// Email system types - provider-agnostic email infrastructure.
// The application code only ever talks to sendTemplatedEmail()/emit
// helpers; swapping the delivery provider is a config change
// (EMAIL_PROVIDER env or Admin > Emails), never a rewrite.
import "server-only";

export type EmailCategory = "ACCOUNT" | "SELLER" | "BILLING" | "BUYER" | "ADMIN";

/** Which user preference gates this template. null = always send. */
export type PrefKey =
  | null
  | "marketing"
  | "promotions"
  | "productAlerts"
  | "savedSearchAlerts"
  | "businessUpdates"
  | "bookingReminders";

export interface TemplateDef {
  key: string;
  category: EmailCategory;
  name: string;
  subject: string;
  heading: string;
  /** Paragraphs separated by blank lines. "- " lines become bullets. **bold** supported. */
  body: string;
  ctaText?: string;
  /** URL template rendered server-side (never from user input). */
  ctaUrl?: string;
  /** Security/billing emails ignore all notification preferences. */
  essential?: boolean;
  /** Preference gate for non-essential templates. */
  pref?: PrefKey;
  variables?: string[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  toUserId?: string | null;
}

export interface SendResult {
  accepted: boolean;
  id?: string;
  provider: string;
  error?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(msg: OutgoingEmail): Promise<SendResult>;
  /** Verify provider configuration; returns human-readable status. */
  status(): Promise<{ ok: boolean; detail: string }>;
}
