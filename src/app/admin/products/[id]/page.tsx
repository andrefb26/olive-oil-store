import { ConfirmButton } from "@/app/admin/confirm-button";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { deleteProduct, updateProduct } from "../../actions";
import { AdminHeader, Flash, type SearchParams } from "../../admin-ui";
import { ProductForm } from "../product-form";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  await requireAdmin(`/admin/products/${id}`);
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) notFound();

  return (
    <>
      <AdminHeader title={`${product.name} · ${product.volume}`} current="/admin/products" isAdmin />
      <Flash query={await searchParams} />
      <ProductForm product={product} action={updateProduct} />
      <form action={deleteProduct} style={{ marginTop: "2.5rem" }}>
        <input type="hidden" name="id" value={product.id} />
        <ConfirmButton className="shop-link-button" message="Apagar este produto? Se já foi vendido, é só retirado da loja." confirmLabel="Apagar">
          Apagar produto (se já foi vendido, é só retirado da loja)
        </ConfirmButton>
      </form>
    </>
  );
}
