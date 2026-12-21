import { T } from "@/components/lang-provider";
import { ConfirmButton } from "@/app/admin/confirm-button";
import type { Product } from "@prisma/client";
import { centsToInput } from "../admin-ui";

/** Shared by "new" and "edit". Plain server-rendered form posting to a Server Action. */
export function ProductForm({ product, action }: { product?: Product; action: (form: FormData) => Promise<void> }) {
  return (
    <form action={action} className="shop-form" style={{ maxWidth: "40rem" }}>
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="name"><T pt="Nome (PT)" en="Name (PT)" /></label>
          <input id="name" name="name" defaultValue={product?.name} required />
        </div>
        <div className="shop-field">
          <label htmlFor="nameEn"><T pt="Nome (EN)" en="Name (EN)" /></label>
          <input id="nameEn" name="nameEn" defaultValue={product?.nameEn} required />
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="slug"><T pt="Identificador" en="Identifier" /></label>
          <input id="slug" name="slug" defaultValue={product?.slug} required pattern="[a-z0-9-]+" />
          <p className="shop-hint"><T pt="A página Produto liga cada cartão a este identificador." en="The Product page links each card to this identifier." /></p>
        </div>
        <div className="shop-field">
          <label htmlFor="volume">Volume</label>
          <input id="volume" name="volume" defaultValue={product?.volume} placeholder="0,75 L" required />
          <p className="shop-hint"><T pt="Usado no preço por litro, obrigatório por lei." en="Used for the price per litre, which is required by law." /></p>
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="price"><T pt="Preço com IVA (€)" en="Price incl. VAT (€)" /></label>
          <input id="price" name="price" inputMode="decimal" defaultValue={product ? centsToInput(product.priceCents) : ""} required />
        </div>
        <div className="shop-field">
          <label htmlFor="weightGrams"><T pt="Peso embalado (g)" en="Packed weight (g)" /></label>
          <input id="weightGrams" name="weightGrams" type="number" min={1} defaultValue={product?.weightGrams ?? 500} required />
          <p className="shop-hint"><T pt="Um peso errado dá portes errados em todas as encomendas." en="A wrong weight gives wrong shipping costs on every order." /></p>
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="stock"><T pt="Stock (unidades)" en="Stock (units)" /></label>
          <input id="stock" name="stock" type="number" min={0} defaultValue={product?.stock ?? 0} />
        </div>
        <div className="shop-field">
          <label htmlFor="sortOrder"><T pt="Ordem" en="Sort order" /></label>
          <input id="sortOrder" name="sortOrder" type="number" min={0} defaultValue={product?.sortOrder ?? 0} />
        </div>
      </div>
      <label className="shop-check">
        <input type="checkbox" name="available" defaultChecked={product?.available ?? true} />
        <T pt="Disponível para venda" en="Available for sale" />
      </label>
      <label className="shop-check">
        <input type="checkbox" name="manageStock" defaultChecked={product?.manageStock ?? false} />
        <T pt="Gerir stock (cada compra desconta; esgota a zero)" en="Track stock (each purchase deducts; sells out at zero)" />
      </label>
      <div>
        <ConfirmButton message={<T pt="Guardar o produto? As alterações aparecem logo na loja." en="Save the product? Changes appear in the shop straight away." />}>
          <T pt="Guardar" en="Save" />
        </ConfirmButton>
      </div>
    </form>
  );
}
