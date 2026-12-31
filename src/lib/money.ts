// Money helpers — all amounts are ZMW (Kwacha), stored as Float.
export function formatKwacha(amount: number | null | undefined, opts?: { compact?: boolean }): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  if (opts?.compact && amount >= 1_000_000) return `K${(amount / 1_000_000).toFixed(1)}M`;
  if (opts?.compact && amount >= 10_000) return `K${(amount / 1_000).toFixed(0)}K`;
  return `K${amount.toLocaleString("en-ZM", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeCommission(amount: number, pct: number): number {
  return round2((amount * pct) / 100);
}

export function priceLabel(price: number, priceType: string): string {
  if (priceType === "OFFER") return "Make an offer";
  if (price <= 0) return "Contact for price";
  return formatKwacha(price);
}

export const PAYMENT_LABELS: Record<string, string> = {
  MTN_MOMO: "MTN Mobile Money",
  AIRTEL_MONEY: "Airtel Money",
  ZAMTEL_KWACHA: "Zamtel Kwacha",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Debit / credit card",
  CASH: "Cash",
  MANUAL: "Manual / verify offline",
  OTHER: "Other",
};

export const PURPOSE_LABELS: Record<string, string> = {
  SUBSCRIPTION: "Subscription",
  LISTING_FEE: "Listing fee",
  PROMOTION: "Listing promotion",
  LEAD_CREDITS: "Lead credits",
  BOOKING: "Booking payment",
  BOOKING_COMMISSION: "Booking commission",
  ADVERTISING: "Advertising campaign",
  VERIFICATION: "Business verification",
  STOREFRONT: "Premium storefront",
  OTHER: "Other",
};

export function paymentRef(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AP-${stamp}-${rand}`;
}

export function bookingRef(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BK-${rand}`;
}

export function requestRef(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RQ-${rand}`;
}

export function invoiceRef(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `INV-${rand}`;
}

export function receiptNumber(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RCP-${stamp}-${rand}`;
}
