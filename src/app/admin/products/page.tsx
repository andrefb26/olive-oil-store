import { T } from "@/components/lang-provider";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { AdminHeader, euros, Flash, type SearchParams } from "../admin-ui";

export default async function AdminProducts({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/products");
  const query = await searchParams;
  const products = await prisma.product.findMany({ orderBy: [{ sortOrder: "asc" }, { priceCents: "asc" }] });

  return (
    <>
      <AdminHeader title={<T pt="Produtos" en="Products" />} current="/admin/products" isAdmin />
      <Flash query={query} />
      <p style={{ marginBottom: "1.5rem" }}>
        <Link className="shop-button is-outline" href="/admin/products/new">
          <T pt="Novo produto" en="New product" />
        </Link>
      </p>
      <table className="shop-table">
        <thead>
          <tr>
            <th><T pt="Produto" en="Product" /></th>
            <th><T pt="Identificador" en="Identifier" /></th>
            <th className="is-num"><T pt="Preço" en="Price" /></th>
            <th className="is-num"><T pt="Peso" en="Weight" /></th>
            <th>Stock</th>
            <th><T pt="Venda" en="On sale" /></th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={`/admin/products/${p.id}`}>
                  <T pt={p.name} en={p.nameEn} /> · {p.volume}
                </Link>
              </td>
              <td className="shop-muted">{p.slug}</td>
              <td className="is-num">{euros(p.priceCents)}</td>
              <td className="is-num">{p.weightGrams} g</td>
              <td>{p.manageStock ? <T pt={`${p.stock} un.`} en={`${p.stock} units`} /> : <T pt="Não gerido" en="Not tracked" />}</td>
              <td>{p.available ? <T pt="Sim" en="Yes" /> : <T pt="Não" en="No" />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="shop-hint" style={{ marginTop: "1rem" }}>
        <T
          pt="A página Produto mostra os cartões cujo identificador corresponde a um destes produtos. Um produto novo precisa de um cartão nessa página para aparecer no site."
          en="The Product page shows the cards whose identifier matches one of these products. A new product needs a card on that page to appear on the site."
        />
      </p>
    </>
  );
}
