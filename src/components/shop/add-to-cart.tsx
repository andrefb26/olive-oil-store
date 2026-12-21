"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { T, useLang } from "@/components/lang-provider";
import { addToCart } from "@/app/cart/actions";
import type { Bilingual } from "@/lib/shop/labels";
import { announceCartChange } from "./cart-count";

export function AddToCart({ slug }: { slug: string }) {
  const { t } = useLang();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "added" | Bilingual>("idle");

  return (
    <>
      <button
        type="button"
        className="shop-button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await addToCart(slug, 1);
            if (result.ok) {
              setStatus("added");
              announceCartChange();
            } else {
              setStatus(result.error);
            }
          })
        }
      >
        <ShoppingBag size={16} aria-hidden="true" />
        {pending ? t("A adicionar…", "Adding…") : t("Adicionar", "Add to cart")}
      </button>
      <p className="oil-buy-status" role="status">
        {status === "added" && (
          <>
            <T pt="Adicionado ao carrinho. " en="Added to your cart. " />
            <Link href="/cart">
              <T pt="Ver carrinho" en="View cart" />
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </>
        )}
        {typeof status === "object" && t(status.pt, status.en)}
      </p>
    </>
  );
}
