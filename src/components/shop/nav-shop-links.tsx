"use client";

import Link from "next/link";
import { ShoppingBag, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useLang } from "@/components/lang-provider";
import { announceCartChange, useCartCount } from "./cart-count";

/** Cart and account icons for the nav bar. */
export function NavShopLinks({ className = "nav-shop" }: { className?: string }) {
  const { t } = useLang();
  const count = useCartCount();
  const pathname = usePathname();

  // A redirect after checkout or login changes the cookie without an event.
  useEffect(() => {
    announceCartChange();
  }, [pathname]);

  return (
    <div className={className}>
      <Link href="/account" className="nav-shop-link" aria-label={t("A minha conta", "My account")}>
        <UserRound size={18} aria-hidden="true" />
      </Link>
      <Link
        href="/cart"
        className="nav-shop-link"
        aria-label={count > 0 ? t(`Carrinho, ${count} artigos`, `Cart, ${count} items`) : t("Carrinho", "Cart")}
      >
        <ShoppingBag size={18} aria-hidden="true" />
        {count > 0 && <span className="nav-cart-badge">{count}</span>}
      </Link>
    </div>
  );
}
