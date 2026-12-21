import { config } from "@/lib/server/config";
import { isUniqueViolation, prisma } from "@/lib/server/prisma";
import { findPayment, markPaid } from "@/lib/server/payments/core";
import { amountToCents, antiPhishingKeyValid, callbackEventId } from "@/lib/server/payments/ifthenpay";

// Ifthenpay callback: the ONLY authorised source of PAID for MB WAY,
// Multibanco and card. Ifthenpay activates it on request, per method:
//   MB WAY / Multibanco:
//   https://DOMAIN/api/webhooks/ifthenpay?key=[ANTI_PHISHING_KEY]&orderId=[ORDER_ID]&amount=[AMOUNT]&requestId=[REQUEST_ID]&reference=[REFERENCE]
//   Card (its callback has no requestId, only the order number as "id"):
//   https://DOMAIN/api/webhooks/ifthenpay?key=[ANTI_PHISHING_KEY]&id=[ORDER_ID]&amount=[AMOUNT]&payment_method=[PAYMENT_METHOD]
// (the parameter names of Ifthenpay's current callback guide; the older
// "valor" name is still read).
//
// There is no body signature, only a shared key. Hence: the key is compared
// in constant time, the payment is found by requestId (never by amounts in
// the body), and markPaid re-checks the amount against the order. Without
// that last step, whoever learned the key could close orders for one cent.
//
// GET is the classic callback; POST with JSON is the newer one.

const METHOD_SUMMARY: Record<string, string> = { MBWAY: "MB WAY", MULTIBANCO: "Multibanco", CARD: "Visa / Mastercard" };

function readFields(url: URL, body: Record<string, unknown>) {
  const source: Record<string, unknown> = { ...Object.fromEntries(url.searchParams), ...body };
  const read = (...names: string[]) => {
    for (const name of names) {
      const value = source[name];
      if (value !== undefined && value !== null && value !== "") return String(value);
    }
    return null;
  };
  return {
    key: read("key", "chave", "antiPhishingKey"),
    requestId: read("requestId", "idpedido", "id_pedido"),
    reference: read("referencia", "reference"),
    orderId: read("orderId", "id"),
    amount: read("valor", "amount"),
    status: read("estado", "status"),
  };
}

async function handle(request: Request, body: Record<string, unknown>) {
  if (!config.ifthenpay.antiPhishingKey) {
    return Response.json({ error: "Callback not configured." }, { status: 503 });
  }

  const fields = readFields(new URL(request.url), body);

  if (!antiPhishingKeyValid(fields.key)) {
    // No detail: a key-guesser must not tell "wrong key" from "unknown payment".
    console.error("[ifthenpay] invalid anti-phishing key");
    return Response.json({ error: "Unauthorized." }, { status: 403 });
  }

  if (!fields.requestId && !fields.reference && !fields.orderId) {
    return Response.json({ error: "Callback without a payment identifier." }, { status: 400 });
  }
  // Without an amount markPaid cannot compare it to the order, so a callback
  // carrying only the key and a requestId would close any order. A 400 makes
  // Ifthenpay retry, which is right: it means the callback URL lacks [AMOUNT].
  if (amountToCents(fields.amount) === null) {
    console.error("[ifthenpay] callback without an amount: check the callback URL has amount=[AMOUNT]");
    return Response.json({ error: "Callback without an amount." }, { status: 400 });
  }

  const eventId = callbackEventId(fields);
  try {
    await prisma.webhookEvent.create({ data: { id: eventId, provider: "IFTHENPAY", type: fields.status || "payment" } });
  } catch (error) {
    if (isUniqueViolation(error)) return Response.json({ received: true, repeated: true });
    throw error;
  }

  const payment =
    (await findPayment({ externalRef: fields.requestId })) ||
    (fields.reference
      ? await prisma.payment.findFirst({
          where: { mbReference: fields.reference, provider: "IFTHENPAY" },
          orderBy: { createdAt: "desc" },
        })
      : null) ||
    // A card callback only names the order: its latest card attempt is the one paid.
    (fields.orderId
      ? await prisma.payment.findFirst({
          where: { provider: "IFTHENPAY", method: "CARD", order: { number: fields.orderId } },
          orderBy: { createdAt: "desc" },
        })
      : null);

  if (!payment) {
    // 200 on purpose: a 4xx would make Ifthenpay retry for days a callback that can never match.
    console.error("[ifthenpay] callback with no matching payment");
    return Response.json({ received: true, unknown: true });
  }

  const result = await markPaid({
    payment,
    amountReceived: amountToCents(fields.amount),
    methodSummary: METHOD_SUMMARY[payment.method] ?? null,
  });

  if (!result.ok) {
    // 200 anyway: retrying does not fix an amount mismatch, and it is recorded on the payment.
    console.error("[ifthenpay] payment refused:", result.reason);
    return Response.json({ received: true, accepted: false });
  }
  return Response.json({ received: true });
}

export async function GET(request: Request) {
  return handle(request, {});
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text.length > 64 * 1024) return Response.json({ error: "Body too large." }, { status: 413 });
    body = text ? JSON.parse(text) : {};
  } catch {
    body = {};
  }
  return handle(request, body);
}
