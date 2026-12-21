import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Início", adminOnly: true },
  { href: "/admin/orders", label: "Encomendas", adminOnly: false },
  { href: "/admin/products", label: "Produtos", adminOnly: true },
  { href: "/admin/users", label: "Utilizadores", adminOnly: true },
  { href: "/admin/settings", label: "Portes", adminOnly: true },
  { href: "/admin/reports", label: "Relatórios", adminOnly: true },
  { href: "/admin/audit", label: "Auditoria", adminOnly: true },
];

/** The nav only hides options; the actions and pages enforce the roles. */
export function AdminNav({ current, isAdmin }: { current: string; isAdmin: boolean }) {
  return (
    <nav className="admin-nav" aria-label="Painel">
      {LINKS.filter((l) => isAdmin || !l.adminOnly).map((l) => (
        <Link key={l.href} href={l.href} aria-current={current === l.href ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
      <Link href="/account">A minha conta</Link>
    </nav>
  );
}

export function AdminHeader({ title, current, isAdmin }: { title: string; current: string; isAdmin: boolean }) {
  return (
    <>
      <p className="shop-kicker">Painel de gestão</p>
      <h1>{title}</h1>
      <AdminNav current={current} isAdmin={isAdmin} />
    </>
  );
}

export function Flash({ query }: { query: Record<string, string | undefined> }) {
  if (query.error) return <p className="shop-alert is-error" role="alert" style={{ marginBottom: "1.5rem" }}>{query.error}</p>;
  if (query.ok) return <p className="shop-alert is-success" role="status" style={{ marginBottom: "1.5rem" }}>{query.ok}</p>;
  return null;
}

export const euros = (cents: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(cents / 100);
export const when = (date: Date) => new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short" }).format(date);
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export type SearchParams = Promise<Record<string, string | undefined>>;
