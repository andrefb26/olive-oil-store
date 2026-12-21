import "server-only";
import type { NotificationStatus } from "@prisma/client";
import { config } from "../config";

// SMS and WhatsApp. To switch gateway, add an adapter with configured() and
// send() to ADAPTERS; nothing outside this file knows who sends messages.
// Twilio is called over plain HTTP: two form fields do not justify a dependency.

// Each 160 GSM-7 characters is a billed segment (70 with some accents).
export const MAX_LENGTH = 320;

type Channel = "SMS" | "WHATSAPP";

const twilio = {
  name: "TWILIO",

  configured(): boolean {
    const t = config.sms.twilio;
    return Boolean(t.accountSid && t.authToken && (t.sender || t.whatsappSender));
  },

  async send({ to, text, channel }: { to: string; text: string; channel: Channel }) {
    const t = config.sms.twilio;
    const whatsapp = channel === "WHATSAPP";
    const from = whatsapp ? t.whatsappSender : t.sender;
    if (!from) throw new Error(`No sender configured for ${channel}.`);

    const body = new URLSearchParams({ To: whatsapp ? `whatsapp:${to}` : to, Body: text });
    // A Messaging Service (MG…) goes in MessagingServiceSid, not From.
    if (!whatsapp && from.startsWith("MG")) body.set("MessagingServiceSid", from);
    else body.set("From", from);

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(t.accountSid!)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${t.accountSid}:${t.authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        signal: AbortSignal.timeout(15_000),
      },
    );

    const data = (await response.json().catch(() => ({}))) as { sid?: string; message?: string };
    // Twilio's message is readable and secret-free; the full body would carry
    // the text sent, which may include a payment reference.
    if (!response.ok) throw new Error(data.message || `Twilio returned ${response.status}.`);
    return { externalId: data.sid ?? null };
  },
};

const ADAPTERS: Record<string, typeof twilio> = { TWILIO: twilio };

function adapter() {
  return ADAPTERS[config.sms.provider] ?? null;
}

export function smsConfigured(): boolean {
  return Boolean(adapter()?.configured());
}

export type SendResult = {
  status: NotificationStatus;
  provider: string | null;
  externalId: string | null;
  failureReason: string | null;
};

/** Never throws: an SMS that does not go out must not undo a purchase. */
export async function sendSms({
  to,
  text,
  channel = config.sms.channel,
}: {
  to: string | null;
  text: string;
  channel?: Channel;
}): Promise<SendResult> {
  const chosen = adapter();

  if (!chosen || !chosen.configured()) {
    if (!config.isProduction && !config.isTest) {
      console.log(`\n--- ${channel} (development) ---\nTo: ${to}\n${text}\n---------------------------\n`);
    }
    return { status: "SKIPPED", provider: null, externalId: null, failureReason: "No SMS gateway configured." };
  }

  if (!to) return { status: "SKIPPED", provider: chosen.name, externalId: null, failureReason: "No phone number." };

  try {
    const { externalId } = await chosen.send({ to, text: text.slice(0, MAX_LENGTH), channel });
    return { status: "SENT", provider: chosen.name, externalId, failureReason: null };
  } catch (error) {
    const message = (error as Error).message;
    console.error("[sms] send failed:", message);
    return { status: "FAILED", provider: chosen.name, externalId: null, failureReason: message };
  }
}
