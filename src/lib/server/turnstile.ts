import "server-only";
import { DEMO_MODE } from "@/lib/demo";
import { clientIp } from "./request";

// Cloudflare Turnstile ("are you human?") on public forms. The browser widget
// adds cf-turnstile-response to the form; this checks it with Cloudflare.
// A token works once and only for the action and hostname it was made for.

export type TurnstileAction = "login" | "signup" | "forgot" | "contact";

export async function verifyTurnstile(form: FormData, action: TurnstileAction): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  // Not configured: let it through in development, tests and the public demo
  // (NEXT_PUBLIC_DEMO_MODE), refuse in production.
  if (!secret) return DEMO_MODE || process.env.NODE_ENV !== "production";

  // Frontend hostnames this deployment serves; production must not list localhost.
  const hostnames = new Set((process.env.TURNSTILE_HOSTNAMES ?? "").split(",").map((h) => h.trim()).filter(Boolean));
  const token = form.get("cf-turnstile-response");
  if (typeof token !== "string" || !token || token.length > 2048 || hostnames.size === 0) return false;

  const ip = await clientIp();
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean; action?: string; hostname?: string };
    return result.success === true && result.action === action && hostnames.has(result.hostname ?? "");
  } catch {
    // Network error or bad answer from Cloudflare: fail closed.
    return false;
  }
}
