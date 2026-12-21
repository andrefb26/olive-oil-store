import Link from "next/link";
import { T } from "@/components/lang-provider";
import { logoutAction } from "./actions";

export function AccountNav({ current, isStaff }: { current: "profile" | "orders"; isStaff: boolean }) {
  return (
    <nav className="shop-tabs" aria-label="Conta">
      <Link href="/account" aria-current={current === "profile" ? "page" : undefined}>
        <T pt="Perfil" en="Profile" />
      </Link>
      <Link href="/account/orders" aria-current={current === "orders" ? "page" : undefined}>
        <T pt="Encomendas" en="Orders" />
      </Link>
      {isStaff && <Link href="/admin"><T pt="Painel de gestão" en="Management panel" /></Link>}
      <form action={logoutAction}>
        <button type="submit" className="shop-link-button">
          <T pt="Sair" en="Sign out" />
        </button>
      </form>
    </nav>
  );
}
