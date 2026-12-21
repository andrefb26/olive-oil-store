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
          <label htmlFor="name">Nome (PT)</label>
          <input id="name" name="name" defaultValue={product?.name} required />
        </div>
        <div className="shop-field">
          <label htmlFor="nameEn">Nome (EN)</label>
          <input id="nameEn" name="nameEn" defaultValue={product?.nameEn} required />
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="slug">Identificador</label>
          <input id="slug" name="slug" defaultValue={product?.slug} required pattern="[a-z0-9-]+" />
          <p className="shop-hint">A página Produto liga cada cartão a este identificador.</p>
        </div>
        <div className="shop-field">
          <label htmlFor="volume">Volume</label>
          <input id="volume" name="volume" defaultValue={product?.volume} placeholder="0,75 L" required />
          <p className="shop-hint">Usado no preço por litro, obrigatório por lei.</p>
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="price">Preço com IVA (€)</label>
          <input id="price" name="price" inputMode="decimal" defaultValue={product ? centsToInput(product.priceCents) : ""} required />
        </div>
        <div className="shop-field">
          <label htmlFor="weightGrams">Peso embalado (g)</label>
          <input id="weightGrams" name="weightGrams" type="number" min={1} defaultValue={product?.weightGrams ?? 500} required />
          <p className="shop-hint">Um peso errado dá portes errados em todas as encomendas.</p>
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="stock">Stock (unidades)</label>
          <input id="stock" name="stock" type="number" min={0} defaultValue={product?.stock ?? 0} />
        </div>
        <div className="shop-field">
          <label htmlFor="sortOrder">Ordem</label>
          <input id="sortOrder" name="sortOrder" type="number" min={0} defaultValue={product?.sortOrder ?? 0} />
        </div>
      </div>
      <label className="shop-check">
        <input type="checkbox" name="available" defaultChecked={product?.available ?? true} />
        Disponível para venda
      </label>
      <label className="shop-check">
        <input type="checkbox" name="manageStock" defaultChecked={product?.manageStock ?? false} />
        Gerir stock (cada compra desconta; esgota a zero)
      </label>
      <div>
        <ConfirmButton message="Guardar o produto? As alterações aparecem logo na loja.">
          Guardar
        </ConfirmButton>
      </div>
    </form>
  );
}
