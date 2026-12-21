import type { ReactNode } from "react";
import Link from "next/link";
import { T } from "@/components/lang-provider";
import { Money, Msg } from "@/components/shop/money";

const LINKS = [
  { href: "/admin", label: { pt: "Início", en: "Home" }, adminOnly: true },
  { href: "/admin/orders", label: { pt: "Encomendas", en: "Orders" }, adminOnly: false },
  { href: "/admin/products", label: { pt: "Produtos", en: "Products" }, adminOnly: true },
  { href: "/admin/users", label: { pt: "Utilizadores", en: "Users" }, adminOnly: true },
  { href: "/admin/settings", label: { pt: "Portes", en: "Shipping" }, adminOnly: true },
  { href: "/admin/reports", label: { pt: "Relatórios", en: "Reports" }, adminOnly: true },
  { href: "/admin/audit", label: { pt: "Auditoria", en: "Audit log" }, adminOnly: true },
];

/** The nav only hides options; the actions and pages enforce the roles. */
export function AdminNav({ current, isAdmin }: { current: string; isAdmin: boolean }) {
  return (
    <nav className="admin-nav" aria-label="Admin">
      {LINKS.filter((l) => isAdmin || !l.adminOnly).map((l) => (
        <Link key={l.href} href={l.href} aria-current={current === l.href ? "page" : undefined}>
          <Msg text={l.label} />
        </Link>
      ))}
      <Link href="/account"><T pt="A minha conta" en="My account" /></Link>
    </nav>
  );
}

export function AdminHeader({ title, current, isAdmin }: { title: ReactNode; current: string; isAdmin: boolean }) {
  return (
    <>
      <p className="shop-kicker"><T pt="Painel de gestão" en="Management panel" /></p>
      <h1>{title}</h1>
      <AdminNav current={current} isAdmin={isAdmin} />
    </>
  );
}

/** Action messages arrive as "português | English"; one without a separator is shown as is. */
function Notice({ text }: { text: string }) {
  const [pt, en = pt] = text.split(" | ");
  return <T pt={pt} en={en} />;
}

export function Flash({ query }: { query: Record<string, string | undefined> }) {
  if (query.error) return <p className="shop-alert is-error" role="alert" style={{ marginBottom: "1.5rem" }}><Notice text={query.error} /></p>;
  if (query.ok) return <p className="shop-alert is-success" role="status" style={{ marginBottom: "1.5rem" }}><Notice text={query.ok} /></p>;
  return null;
}

export const euros = (cents: number) => <Money cents={cents} />;
const dateTime = {
  pt: new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short" }),
  en: new Intl.DateTimeFormat("en-IE", { dateStyle: "short", timeStyle: "short" }),
};
export const when = (date: Date) => <T pt={dateTime.pt.format(date)} en={dateTime.en.format(date)} />;
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export type SearchParams = Promise<Record<string, string | undefined>>;
