import "server-only";
import type { User } from "@prisma/client";
import { prisma } from "./prisma";
import { clientIp } from "./request";

// What staff do in the admin panel ("who refunded €400?"). The actor's name is
// copied so the entry stays readable after the account is deleted. Never
// store passwords, tokens, webhook bodies or payment data beyond amounts.

export async function audit(
  actor: Pick<User, "id" | "name"> | null,
  action: string,
  targetId: string | null = null,
  details: Record<string, unknown> | null = null,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actor?.id ?? null,
        actorName: actor?.name ?? null,
        action,
        targetId,
        details: details ? JSON.stringify(details) : null,
        ip: actor ? await clientIp().catch(() => null) : null,
      },
    });
  } catch (error) {
    // An audit failure must not undo or fail the operation that already happened.
    console.error("[audit] failed to record:", (error as Error).message);
  }
}
