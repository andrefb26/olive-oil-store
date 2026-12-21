import "server-only";
import crypto from "node:crypto";
import type { Order, User } from "@prisma/client";
import { config } from "./config";
import { safeEqual } from "./tokens";

// Access to an order without a session.
//
// The token is an HMAC of the order id under the server secret: unguessable
// without the secret, never stored, and reproducible, so every email about
// the order (payment confirmed, shipped) can carry a working link.
// The old store stored a random token's hash, which meant later emails could
// not link guests to their order. Rotating COOKIE_SECRET invalidates links.
//
// The order id alone NEVER grants access: it shows up in URLs, histories and
// logs, which does not make it a secret.

export function orderAccessToken(orderId: string): string {
  return crypto.createHmac("sha256", config.cookieSecret).update(`order:${orderId}`).digest("base64url");
}

export function orderTokenMatches(orderId: string, token: string | null | undefined): boolean {
  if (!token) return false;
  return safeEqual(token, orderAccessToken(orderId));
}

/** Absolute link to the order page a customer can always open. */
export function orderUrl(orderId: string): string {
  return `${config.appUrl}/order/${orderId}?t=${orderAccessToken(orderId)}`;
}

/** Token, owning account, or staff. */
export function canViewOrder(
  order: Pick<Order, "id" | "userId">,
  token: string | null | undefined,
  user: Pick<User, "id" | "role"> | null,
): boolean {
  if (orderTokenMatches(order.id, token)) return true;
  if (!user) return false;
  if (user.role === "ADMIN" || user.role === "STAFF") return true;
  return Boolean(order.userId && order.userId === user.id);
}
