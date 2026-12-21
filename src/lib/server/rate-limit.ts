import "server-only";
import { config } from "./config";
import { clientIp } from "./request";

// Fixed-window limiter kept in memory. On a single Node server it covers the
// whole site; on serverless hosts each instance counts separately, so treat it
// as a brake rather than a guarantee. Per-account login lockout lives in the
// database (see login-attempts.ts) and does not have this limitation.

const buckets = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(name: string, limit: number, windowMs: number): Promise<boolean> {
  if (config.isTest) return true;

  const ip = (await clientIp()) ?? "unknown";
  const key = `${name}:${ip}`;
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) sweep(now);
    return true;
  }

  bucket.count += 1;
  return bucket.count <= limit;
}

function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}
