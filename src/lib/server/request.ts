import "server-only";
import { headers } from "next/headers";

/** Client IP: Cloudflare's own header first (clients cannot forge it), else the first proxy hop. */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const cloudflare = h.get("cf-connecting-ip")?.trim();
  if (cloudflare) return cloudflare;
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || null;
  return h.get("x-real-ip");
}

export async function userAgent(): Promise<string | null> {
  const h = await headers();
  return h.get("user-agent")?.slice(0, 255) || null;
}

/** Only same-site paths, to avoid an open redirect through ?next=. */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}
