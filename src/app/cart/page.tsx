import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { T } from "@/components/lang-provider";
import { Money } from "@/components/shop/money";
import { CartSync } from "@/components/shop/cart-sync";
import { readCart, resolveCart } from "@/lib/server/cart";
import { getCurrentUser } from "@/lib/server/session";
import { estimateCarrierCost } from "@/lib/server/shipping";
import { SHIPPING_ZONE, MAX_QUANTITY } from "@/lib/shop/labels";
import { setCartQuantity } from "./actions";

export const metadata: Metadata = {
  title: "Carrinho · Lagar de Azeite de Cossourado",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const cart = await resolveCart(await readCart());
  const user = await getCurrentUser();
  // Estimate with the real cart weight. The final value depends on the
  // address and is computed at checkout.
  const estimate = cart.lines.length > 0 ? await estimateCarrierCost(cart.lines, user?.postalCode ?? null) : null;
  const zone = estimate ? SHIPPING_ZONE[estimate.zone] : null;

  return (
    <div className="shop-page">
      <CartSync count={cart.itemCount} />
      <p className="shop-kicker">
        <T pt="A sua compra" en="Your order" />
      </p>
      <h1>
        <T pt="Carrinho" en="Cart" />
      </h1>

      {cart.lines.length === 0 ? (
        <div className="shop-section">
          <p className="shop-lead">
            <T pt="O carrinho está vazio." en="Your cart is empty." />
          </p>
          <Link href="/product" className="shop-button">
            <T pt="Ver os nossos azeites" en="See our olive oils" />
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="shop-grid" style={{ marginTop: "2rem" }}>
          <ul className="shop-lines">
            {cart.lines.map(({ product, quantity, totalCents }) => (
              <li className="shop-line" key={product.id}>
                <div>
                  <p className="shop-line-name">
                    <T pt={product.name} en={product.nameEn} />
                  </p>
                  <p className="shop-muted">
                    {product.volume} · <Money cents={product.priceCents} />
                  </p>
                </div>
                <form action={setCartQuantity} className="shop-qty">
                  <input type="hidden" name="slug" value={product.slug} />
                  <button type="submit" name="quantity" value={quantity - 1} aria-label="−1">
                    −
                  </button>
                  <output aria-live="polite">{quantity}</output>
                  <button
                    type="submit"
                    name="quantity"
                    value={quantity + 1}
                    aria-label="+1"
                    disabled={quantity >= MAX_QUANTITY || (product.manageStock && quantity >= product.stock)}
                  >
                    +
                  </button>
                </form>
                <div className="shop-line-total">
                  <Money cents={totalCents} />
                  <form action={setCartQuantity}>
                    <input type="hidden" name="slug" value={product.slug} />
                    <button type="submit" name="quantity" value={0} className="shop-link-button">
                      <T pt="Remover" en="Remove" />
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>

          <aside className="shop-summary">
            <h2>
              <T pt="Resumo" en="Summary" />
            </h2>
            <div className="shop-sum-row">
              <span>
                <T pt="Subtotal" en="Subtotal" />
              </span>
              <Money cents={cart.subtotalCents} />
            </div>
            {estimate && zone && (
              <div className="shop-sum-row">
                <span>
                  <T pt="Envio" en="Shipping" />
                  <br />
                  <span className="shop-muted">
                    <T pt={`estimativa, ${zone.pt}`} en={`estimate, ${zone.en}`} />
                  </span>
                </span>
                {estimate.costCents === 0 ? <T pt="Grátis" en="Free" /> : <Money cents={estimate.costCents} />}
              </div>
            )}
            <p className="shop-muted">
              <T
                pt="Levantamento no lagar sem custos. O valor final do envio é calculado no checkout, com a sua morada."
                en="Free pickup at the mill. The final shipping cost is calculated at checkout, from your address."
              />
            </p>
            <Link href="/checkout" className="shop-button is-block">
              <T pt="Finalizar compra" en="Checkout" />
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
