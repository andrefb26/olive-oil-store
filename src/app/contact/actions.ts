"use server";

import { headers } from "next/headers";
import { BUSINESS } from "@/lib/business";
import { canSend, clientAddress, recordSend } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/server/turnstile";

export type ContactStatus = "idle" | "sent" | "invalid" | "limited" | "error" | "not-human";

const MAX_LENGTH = 5000;

// Control characters (line breaks included) in a one-line field could add
// headers to the email that FormSubmit builds.
function hasControlCharacters(value: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(value);
}

/**
 * Sends the contact form to the official email through FormSubmit (formsubmit.co).
 * ponytail: FormSubmit needs no account, which suits testing. The first message
 * to a new address sends an activation email instead; click it once.
 * Change to a provider with an API key (for example Resend) for production.
 */
export async function sendContactMessage(
  _previous: ContactStatus,
  formData: FormData,
): Promise<ContactStatus> {
  // Bots fill the hidden field; people do not. Act as if the message went out.
  if (formData.get("company")) return "sent";
  if (!(await verifyTurnstile(formData, "contact"))) return "not-human";

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  if (
    !name ||
    !message ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    hasControlCharacters(name) ||
    hasControlCharacters(email) ||
    name.length > 200 ||
    email.length > 200 ||
    message.length > MAX_LENGTH
  ) {
    return "invalid";
  }

  const to = BUSINESS.email;

  const requestHeaders = await headers();
  // Without a client address (for example a local server with no proxy), the
  // visitor cannot be told apart from others, so the limit does not apply.
  const client = clientAddress(requestHeaders);
  if (client && !canSend(client)) {
    console.warn("Contact form rate limit reached.");
    return "limited";
  }

  // FormSubmit checks where the form comes from, so pass the site origin on.
  const origin = requestHeaders.get("origin") ?? "";

  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(to)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(origin && { Origin: origin, Referer: `${origin}/contact` }),
        },
        body: JSON.stringify({
          name,
          email,
          message,
          _replyto: email,
          _subject: `Mensagem do site: ${name}`,
          _template: "table",
        }),
        // Do not keep the visitor waiting if FormSubmit does not answer.
        signal: AbortSignal.timeout(15_000),
      },
    );
    const result = (await response.json().catch(() => null)) as {
      success?: string | boolean;
      message?: string;
    } | null;
    if (!response.ok || String(result?.success) !== "true") {
      console.error("FormSubmit did not accept the message:", result?.message);
      return "error";
    }
    // Only messages that went out count, so a failed send does not use up
    // the visitor's limit.
    if (client) recordSend(client);
    return "sent";
  } catch (error) {
    console.error("Could not reach FormSubmit:", error);
    return "error";
  }
}
