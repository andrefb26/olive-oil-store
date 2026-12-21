import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { T } from "@/components/lang-provider";
import { getCurrentUser } from "@/lib/server/session";
import { RegisterForm } from "../forms";

export const metadata: Metadata = { title: "Criar conta · Lagar de Azeite de Cossourado", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  if (await getCurrentUser()) redirect("/account");

  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        <T pt="Criar conta" en="Create account" />
      </h1>
      <p className="shop-lead">
        <T pt="Já tem conta? " en="Already have one? " />
        <Link href="/account/login">
          <T pt="Entrar" en="Sign in" />
        </Link>
      </p>
      {/* Coming from a guest order page: the account is linked to that order. */}
      <RegisterForm email={query.email ?? ""} order={query.order ?? ""} token={query.t ?? ""} />
    </div>
  );
}
