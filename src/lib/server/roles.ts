import "server-only";
import type { Role, User } from "@prisma/client";
import { prisma } from "./prisma";

// Two rules that must hold on EVERY path that changes a role or deactivates an
// account (edit form, one-click promotion, delete), or the admin panel can end
// up locked with no way back in through the application.

export const ROLES: Role[] = ["ADMIN", "STAFF", "CUSTOMER"];

export async function countActiveAdmins(excludeId?: string): Promise<number> {
  return prisma.user.count({
    where: { role: "ADMIN", active: true, ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
}

/** An error message ("português | English"), or null when the change may go ahead. */
export async function checkRoleChange({
  target,
  newRole,
  newActive,
  actorId,
}: {
  target: Pick<User, "id" | "role" | "active">;
  newRole: Role;
  newActive: boolean;
  actorId: string;
}): Promise<string | null> {
  // Admins are created outside the panel (seed / database), never promoted from it.
  if (newRole === "ADMIN" && target.role !== "ADMIN") {
    return "Não é possível promover contas a administrador. | Accounts cannot be promoted to administrator.";
  }

  const staysAdmin = newRole === "ADMIN" && newActive;

  if (target.id === actorId && !staysAdmin) {
    return "Não pode alterar o seu próprio papel nem desativar a sua conta. | You cannot change your own role or deactivate your own account.";
  }

  const wasActiveAdmin = target.role === "ADMIN" && target.active;
  if (wasActiveAdmin && !staysAdmin && (await countActiveAdmins(target.id)) === 0) {
    return "Esta é a última conta de administrador ativa: não pode ser alterada. | This is the last active administrator account: it cannot be changed.";
  }

  return null;
}
