import { T } from "@/components/lang-provider";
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
      <AdminHeader title={<><T pt={product.name} en={product.nameEn} /> · {product.volume}</>} current="/admin/products" isAdmin />
      <Flash query={await searchParams} />
      <ProductForm product={product} action={updateProduct} />
      <form action={deleteProduct} style={{ marginTop: "2.5rem" }}>
        <input type="hidden" name="id" value={product.id} />
        <ConfirmButton className="shop-link-button" message={<T pt="Apagar este produto? Se já foi vendido, é só retirado da loja." en="Delete this product? If it has already been sold, it is only removed from the shop." />} confirmLabel={<T pt="Apagar" en="Delete" />}>
          <T pt="Apagar produto (se já foi vendido, é só retirado da loja)" en="Delete product (if already sold, it is only removed from the shop)" />
        </ConfirmButton>
      </form>
    </>
  );
}
