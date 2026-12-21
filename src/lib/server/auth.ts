import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Role, User } from "@prisma/client";
import { getCurrentUser } from "./session";

// Permissions are decided here, on the server. What the navigation shows or
// hides is cosmetic. Every Server Action re-checks: a page guard does not
// protect the actions it renders.

export async function requireUser(next?: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/account/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return user;
}

/** Signed-in user with one of the roles. Others get a 404 (the page's existence is not advertised). */
export async function requireRole(roles: Role[], next?: string): Promise<User> {
  const user = await requireUser(next);
  if (!roles.includes(user.role)) notFound();
  return user;
}

export const requireStaff = (next?: string) => requireRole(["ADMIN", "STAFF"], next);
export const requireAdmin = (next?: string) => requireRole(["ADMIN"], next);
