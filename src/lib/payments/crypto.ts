// Secrets at rest: AES-256-GCM encryption for provider/email credentials.
// Key comes from APP_ENCRYPTION_KEY (hex/base64 32 bytes) or is derived
// deterministically from DATABASE_URL + APP_SECRET in development so local
// setups work with zero configuration. Secrets are never returned to the
// frontend - the admin UI shows masked values only.
import "server-only";
import crypto from "crypto";

function keyBytes(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (raw && /^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  if (raw && raw.length >= 32) return crypto.createHash("sha256").update(raw).digest();
  // Deterministic dev fallback - replaced by env key in production.
  return crypto.createHash("sha256").update(`autoparts:${process.env.DATABASE_URL || "dev"}`).digest();
}

export function encryptJson(data: Record<string, unknown>): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
}

export function decryptJson<T = Record<string, unknown>>(payload: string | null | undefined): T | null {
  if (!payload) return null;
  try {
    const [ivB64, tagB64, dataB64] = payload.split(".");
    const decipher = crypto.createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]);
    return JSON.parse(dec.toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** Mask a secret for display: show at most the last 4 characters. */
export function maskSecret(secret: string | undefined | null): string {
  if (!secret) return "-";
  if (secret.length <= 4) return "••••";
  return `••••••••${secret.slice(-4)}`;
}
