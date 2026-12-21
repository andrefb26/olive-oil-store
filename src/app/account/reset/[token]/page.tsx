import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/components/lang-provider";
import { prisma } from "@/lib/server/prisma";
import { hashToken } from "@/lib/server/tokens";
import { ResetForm } from "../../forms";

export const metadata: Metadata = {
  title: "Nova password · Lagar de Azeite de Cossourado",
  robots: { index: false },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { token } = await params;
  // From the "Ative a sua conta" email sent after a first order.
  const activate = (await searchParams).activate === "1";
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  const valid = Boolean(row && !row.usedAt && row.expiresAt > new Date());

  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        {activate ? <T pt="Ativar a conta" en="Activate your account" /> : <T pt="Nova password" en="New password" />}
      </h1>
      {valid && activate && (
        <p className="shop-lead">
          <T
            pt="Escolha uma password para confirmar o seu email e ver as suas encomendas."
            en="Choose a password to confirm your email and see your orders."
          />
        </p>
      )}
      {valid ? (
        <ResetForm token={token} activate={activate} />
      ) : (
        <p className="shop-alert is-error">
          <T pt="Este link já não é válido. " en="This link is no longer valid. " />
          <Link href="/account/forgot">
            <T pt="Pedir um novo" en="Request a new one" />
          </Link>
        </p>
      )}
    </div>
  );
}
