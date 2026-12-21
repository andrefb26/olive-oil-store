import { connection } from "next/server";
import { T } from "@/components/lang-provider";
import { AddToCart } from "@/components/shop/add-to-cart";
import { prisma } from "@/lib/server/prisma";
import { canBuy } from "@/lib/server/stock";
import { formatMoney, pricePerLitre } from "@/lib/shop/money";

type ShopProduct = {
  slug: string;
  priceCents: number;
  volume: string;
  buyable: boolean;
};

/**
 * Current prices and availability, read at request time so an admin price
 * change shows at once. If the database is unreachable the page still renders,
 * just without the buy block.
 */
export async function loadShopProducts(slugs: string[]): Promise<Map<string, ShopProduct>> {
  await connection();
  try {
    const rows = await prisma.product.findMany({ where: { slug: { in: slugs } } });
    return new Map(
      rows.map((p) => [p.slug, { slug: p.slug, priceCents: p.priceCents, volume: p.volume, buyable: canBuy(p) }]),
    );
  } catch (error) {
    console.error("[product] could not load prices:", (error as Error).message);
    return new Map();
  }
}

export function ProductBuy({ product }: { product: ShopProduct | undefined }) {
  if (!product) return null;
  const perLitre = [pricePerLitre(product.priceCents, product.volume, "pt"), pricePerLitre(product.priceCents, product.volume, "en")];

  return (
    <div className="oil-buy">
      <p className="oil-price">
        <strong>
          <T pt={formatMoney(product.priceCents, "pt")} en={formatMoney(product.priceCents, "en")} />
        </strong>
        {perLitre[0] && (
          <span>
            <T pt={`${perLitre[0]} · IVA incluído`} en={`${perLitre[1]} · VAT included`} />
          </span>
        )}
      </p>
      {product.buyable ? (
        <AddToCart slug={product.slug} />
      ) : (
        <span className="oil-sold-out">
          <T pt="Esgotado de momento" en="Currently sold out" />
        </span>
      )}
    </div>
  );
}
