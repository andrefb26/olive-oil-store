import "server-only";
import { config } from "./config";

// Single exit for email. With RESEND_API_KEY it sends through Resend's HTTP API
// (SMTP does not work on Cloudflare Workers); without it, it prints to the
// console in development and fails in production, where password recovery and
// payment confirmations depend on it.

export function emailConfigured(): boolean {
  return Boolean(config.email.resendApiKey);
}

/** A file sent with the email; with content_id, HTML can show it inline as cid:<content_id>. */
export type EmailAttachment = { filename: string; content: string; content_id?: string };

/** html is optional; text is always sent too, for email apps that do not show HTML. */
export async function sendEmail({
  to,
  subject,
  text,
  html,
  attachments,
}: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachment[];
}) {
  const apiKey = config.email.resendApiKey;
  if (!apiKey) {
    if (config.isProduction) {
      throw new Error("RESEND_API_KEY is not set. Configure email before going to production.");
    }
    if (!config.isTest) {
      console.log(`\n--- EMAIL (development) ---\nTo:      ${to}\nSubject: ${subject}\n${text}\n---------------------------\n`);
    }
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({ from: config.email.from, to, subject, text, html, attachments }),
  });
  if (!response.ok) throw new Error(`Resend refused the email (${response.status}): ${await response.text()}`);
}
