// Zambian phone-number normalisation (shared by server actions and API routes).
// Valid Zambian mobiles: 07x/09x local (9 digits after leading 0) → +260 + 9 digits.
export function normaliseZmPhone(raw: string): string | null {
  const digits = (raw || "").replace(/[^0-9]/g, "");
  let local = "";
  if (digits.startsWith("260") && digits.length === 12) local = digits.slice(3);
  else if (digits.startsWith("0") && digits.length === 10) local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  else return null;
  // Airtel: 075-077 / 095-097; MTN: 076-077 / 096; Zamtel: 077 / 095-097 range overlap is accepted loosely here.
  if (!/^[79][5-7][0-9]{7}$/.test(local)) return null;
  return "+260" + local;
}
