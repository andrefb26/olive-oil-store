import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "@prisma/client";
import { config } from "./config";
import { prisma } from "./prisma";
import { clientIp, userAgent } from "./request";
import { generateToken, hashToken, sign, unsign } from "./tokens";

// Opaque-token sessions in an httpOnly cookie. The database stores only the
// SHA-256 of the token: whoever reads the Session table cannot impersonate
// anyone.

export const sessionCookieName = () => `${config.cookiePrefix}session`;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Creates the session and sets the cookie. Server Actions only. */
export async function startSession(userId: string): Promise<void> {
  const { token, hash } = generateToken();
  await prisma.session.create({
    data: {
      tokenHash: hash,
      userId,
      expiresAt: new Date(Date.now() + config.sessionMaxAgeMs),
      userAgent: await userAgent(),
      ip: await clientIp(),
    },
  });

  const store = await cookies();
  store.set(sessionCookieName(), sign(token), {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: config.sessionMaxAgeMs / 1000,
  });
}

/**
 * The signed-in user, or null. Cached per request. The cookie lifetime is
 * extended by the proxy; here only the database expiry slides, at most once a
 * day so a normal visit does not write on every request.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const store = await cookies();
  const token = unsign(store.get(sessionCookieName())?.value);
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt < new Date() || !session.user.active) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  const renewed = new Date(Date.now() + config.sessionMaxAgeMs);
  if (renewed.getTime() - session.expiresAt.getTime() > DAY_MS) {
    await prisma.session.update({ where: { id: session.id }, data: { expiresAt: renewed } });
  }

  return session.user;
});

/** Ends the current session. Server Actions only. */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = unsign(store.get(sessionCookieName())?.value);
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  // Same attributes as when set: a __Host- cookie is only deleted with Secure.
  store.set(sessionCookieName(), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: 0,
  });
}

/** Revokes every session of a user (password change, role change, deactivation). */
export async function revokeSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
