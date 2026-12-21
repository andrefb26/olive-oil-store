import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";
import { T } from "@/components/lang-provider";
import { getCurrentUser } from "@/lib/server/session";
import { safeNextPath } from "@/lib/server/request";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Entrar · Lagar de Azeite de Cossourado", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  if (await getCurrentUser()) redirect("/account");
  const next = safeNextPath(query.next) ?? "";

  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        <T pt="Entrar" en="Sign in" />
      </h1>
      {query.reset === "1" && (
        <p className="shop-alert is-success" style={{ margin: "1rem 0" }}>
          <T pt="Password alterada. Já pode entrar." en="Password changed. You can sign in now." />
        </p>
      )}
      {query.activated === "1" && (
        <p className="shop-alert is-success" style={{ margin: "1rem 0" }}>
          <T pt="Conta ativada. Já pode entrar." en="Account activated. You can sign in now." />
        </p>
      )}
      {query.registered === "1" && (
        <p className="shop-alert is-success" style={{ margin: "1rem 0" }}>
          <T
            pt="Conta criada. Enviámos-lhe um email: abra o link para confirmar o seu email e depois entre aqui."
            en="Account created. We have sent you an email: open the link to confirm your email, then sign in here."
          />
        </p>
      )}
      {query.verified === "1" && (
        <p className="shop-alert is-success" style={{ margin: "1rem 0" }}>
          <T pt="Email confirmado. Já pode entrar." en="Email confirmed. You can sign in now." />
        </p>
      )}
      {query.verified === "0" && (
        <p className="shop-alert is-error" style={{ margin: "1rem 0" }}>
          <T
            pt="Este link já não é válido. Entre com o seu email e password para receber um novo."
            en="This link is no longer valid. Sign in with your email and password to get a new one."
          />
        </p>
      )}
      <p className="shop-lead">
        <T pt="Ainda não tem conta? " en="No account yet? " />
        <Link href="/account/register" className="shop-next-link">
          <T pt="Criar conta" en="Create one" />
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </p>
      <LoginForm next={next} />
    </div>
  );
}
