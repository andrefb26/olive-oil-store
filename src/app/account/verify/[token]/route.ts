import { redirect } from "next/navigation";
import { validAccountToken } from "@/lib/server/account-links";
import { prisma } from "@/lib/server/prisma";
import { hashToken } from "@/lib/server/tokens";

// The link in the "Confirme o seu email" message. It does not use the token
// up: mail scanners open links before people do, and the second visit must
// still work. Confirming twice changes nothing.
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await validAccountToken(hashToken(token));
  if (!row) redirect("/account/login?verified=0");
  await prisma.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
  redirect("/account/login?verified=1");
}
