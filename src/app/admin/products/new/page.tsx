import { T } from "@/components/lang-provider";
import { requireAdmin } from "@/lib/server/auth";
import { createProduct } from "../../actions";
import { AdminHeader, Flash, type SearchParams } from "../../admin-ui";
import { ProductForm } from "../product-form";

export default async function NewProduct({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/products/new");
  return (
    <>
      <AdminHeader title={<T pt="Novo produto" en="New product" />} current="/admin/products" isAdmin />
      <Flash query={await searchParams} />
      <ProductForm action={createProduct} />
    </>
  );
}
