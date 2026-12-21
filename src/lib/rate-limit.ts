// A small in-memory rate limit for the contact form. It stops a script from
// filling the inbox. The counts live in server memory: they reset when the
// server restarts, and each server instance keeps its own counts.

const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;
// Keeps memory bounded: when the table is full, the least recently active
// visitor is dropped. A Map keeps insertion order, and every write re-inserts
// its key, so the first key is always the least recent one.
const MAX_TRACKED = 10_000;

const sendsByClient = new Map<string, number[]>();

function recentSends(client: string, now: number): number[] {
  const recent = (sendsByClient.get(client) ?? []).filter(
    (time) => now - time < WINDOW_MS,
  );
  if (recent.length === 0) sendsByClient.delete(client);
  return recent;
}

/** True when the visitor may send another message now. Records nothing. */
export function canSend(client: string): boolean {
  return recentSends(client, Date.now()).length < LIMIT;
}

/** Counts one message that went out. Call it only after a successful send. */
export function recordSend(client: string): void {
  const now = Date.now();
  const recent = recentSends(client, now);
  sendsByClient.delete(client);
  if (sendsByClient.size >= MAX_TRACKED) {
    const oldest = sendsByClient.keys().next().value;
    if (oldest !== undefined) sendsByClient.delete(oldest);
  }
  sendsByClient.set(client, [...recent, now]);
}

/**
 * The visitor's IP address, or undefined when the request does not say.
 * Cloudflare sets cf-connecting-ip itself, overwriting any value the client
 * sent. Without it (local development), a proxy adds the client address at the
 * end of x-forwarded-for, so the last entry is the one to trust.
 */
export function clientAddress(requestHeaders: Headers): string | undefined {
  const cloudflare = requestHeaders.get("cf-connecting-ip")?.trim();
  if (cloudflare) return cloudflare;
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",").pop();
  return forwarded?.trim() || requestHeaders.get("x-real-ip")?.trim() || undefined;
}
