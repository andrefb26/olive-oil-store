import "server-only";
import crypto from "node:crypto";
import { config } from "./config";

// Access tokens for things reachable without a session: a guest's order page,
// an invoice link, a password reset, a session cookie.
//  1. The plain value only exists in the link or cookie; the database keeps
//     the SHA-256, so reading the table is not enough to forge one.
//  2. 32 bytes of CSPRNG output. An order id is guessable; this is not.
//  3. Comparisons are constant-time.

export function generateToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function tokenMatches(token: string | null | undefined, storedHash: string | null | undefined): boolean {
  if (!token || !storedHash) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(String(storedHash), "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

// --- Signed cookie values ---------------------------------------------------

function signature(value: string): string {
  return crypto.createHmac("sha256", config.cookieSecret).update(value).digest("base64url");
}

/** "value.signature" */
export function sign(value: string): string {
  return `${value}.${signature(value)}`;
}

/** The original value, or null when the signature does not match. */
export function unsign(signed: string | null | undefined): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = signed.slice(0, dot);
  return safeEqual(signed.slice(dot + 1), signature(value)) ? value : null;
}
