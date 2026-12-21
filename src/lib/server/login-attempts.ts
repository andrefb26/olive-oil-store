import "server-only";
import { config } from "./config";
import { prisma } from "./prisma";

// Throttles repeated failed logins against the SAME account. The per-IP limit
// misses an attack spread over many addresses. The message shown never tells
// "locked" apart from "wrong credentials", or accounts become enumerable.

export const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

export async function isLocked(email: string): Promise<boolean> {
  if (config.isTest) return false;
  const row = await prisma.loginAttempt.findUnique({ where: { email } });
  return Boolean(row?.blockedUntil && row.blockedUntil > new Date());
}

export async function recordFailure(email: string): Promise<void> {
  if (config.isTest) return;
  const now = new Date();
  const row = await prisma.loginAttempt.findUnique({ where: { email } });
  const inWindow = row && now.getTime() - row.lastFailure.getTime() < WINDOW_MS;
  const failures = (inWindow ? row.failures : 0) + 1;
  const blockedUntil = failures >= MAX_FAILURES ? new Date(now.getTime() + LOCK_MS) : null;

  await prisma.loginAttempt.upsert({
    where: { email },
    update: { failures, lastFailure: now, blockedUntil },
    create: { email, failures, lastFailure: now, blockedUntil },
  });
}

export async function clearFailures(email: string): Promise<void> {
  if (config.isTest) return;
  await prisma.loginAttempt.deleteMany({ where: { email } });
}
