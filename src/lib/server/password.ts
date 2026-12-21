import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

// PBKDF2-SHA256 through WebCrypto: native on Cloudflare Workers, where pure-JS
// bcrypt is far over the CPU limit. 100,000 is the most iterations Workers allow.
// Stored as pbkdf2$<iterations>$<salt base64>$<hash base64>.
const ITERATIONS = 100_000;
export const MIN_PASSWORD_LENGTH = 10;

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2$${ITERATIONS}$${Buffer.from(salt).toString("base64")}$${Buffer.from(hash).toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  // Accounts made before the move still hold bcrypt hashes; login upgrades them (see needsRehash).
  if (stored.startsWith("$2")) return bcrypt.compare(password, stored);
  const [scheme, iterations, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await pbkdf2(password, new Uint8Array(Buffer.from(salt, "base64")), Number(iterations));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** True for a hash in an old format or with fewer iterations: rehash it after a successful login. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith(`pbkdf2$${ITERATIONS}$`);
}
