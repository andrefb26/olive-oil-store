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
      <AdminHeader title="Produtos" current="/admin/products" isAdmin />
      <Flash query={query} />
      <p style={{ marginBottom: "1.5rem" }}>
        <Link className="shop-button is-outline" href="/admin/products/new">
          Novo produto
        </Link>
      </p>
      <table className="shop-table">
        <thead>
          <tr>
            <th>Produto</th>
            <th>Identificador</th>
            <th className="is-num">Preço</th>
            <th className="is-num">Peso</th>
            <th>Stock</th>
            <th>Venda</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={`/admin/products/${p.id}`}>
                  {p.name} · {p.volume}
                </Link>
              </td>
              <td className="shop-muted">{p.slug}</td>
              <td className="is-num">{euros(p.priceCents)}</td>
              <td className="is-num">{p.weightGrams} g</td>
              <td>{p.manageStock ? `${p.stock} un.` : "Não gerido"}</td>
              <td>{p.available ? "Sim" : "Não"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="shop-hint" style={{ marginTop: "1rem" }}>
        A página Produto mostra os cartões cujo identificador corresponde a um destes produtos. Um produto novo precisa de
        um cartão nessa página para aparecer no site.
      </p>
    </>
  );
}
