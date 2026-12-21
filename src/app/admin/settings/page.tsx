import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import { LocalizedInput } from "@/components/shop/localized-input";
import { ConfirmButton } from "@/app/admin/confirm-button";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import {
  DEFAULT_EXTRA_KG,
  DEFAULT_FALLBACK_COST,
  freeShippingKey,
  readIntSetting,
  SETTING_EXTRA_KG,
  SETTING_FALLBACK_COST,
  ZONES,
} from "@/lib/server/shipping";
import { SHIPPING_ZONE } from "@/lib/shop/labels";
import { deleteShippingRate, saveShippingRate, saveShippingSettings } from "../actions";
import { AdminHeader, centsToInput, euros, Flash, type SearchParams } from "../admin-ui";

export default async function AdminSettings({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/settings");
  const query = await searchParams;
  const [rates, fallback, extra, free] = await Promise.all([
    prisma.shippingRate.findMany({ orderBy: [{ zone: "asc" }, { maxWeightGrams: "asc" }] }),
    readIntSetting(SETTING_FALLBACK_COST, DEFAULT_FALLBACK_COST),
    readIntSetting(SETTING_EXTRA_KG, DEFAULT_EXTRA_KG),
    Promise.all(ZONES.map(async (zone) => [zone, await readIntSetting(freeShippingKey(zone), 0)] as const)),
  ]);

  return (
    <>
      <AdminHeader title={<T pt="Portes" en="Shipping" />} current="/admin/settings" isAdmin />
      <Flash query={query} />
      <p className="shop-lead">
        <T
          pt="Os portes são calculados pelo peso total da encomenda. Só entregamos em Portugal continental; os códigos postais da Madeira e dos Açores (9000–9999) são recusados no checkout. Os valores são com IVA e só afetam encomendas novas."
          en="Shipping is calculated from the total weight of the order. We only deliver to mainland Portugal; Madeira and Azores postcodes (9000–9999) are rejected at checkout. Amounts include VAT and only affect new orders."
        />
      </p>

      <div className="shop-grid">
        <section className="shop-section">
          <h2><T pt="Escalões por peso" en="Weight brackets" /></h2>
          {ZONES.map((zone) => (
            <div key={zone} style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "1.2rem", marginBottom: "0.5rem" }}><Msg text={SHIPPING_ZONE[zone]} /></h3>
              <table className="shop-table">
                <tbody>
                  {rates
                    .filter((r) => r.zone === zone)
                    .map((r) => (
                      <tr key={r.id}>
                        <td><T pt={`até ${(r.maxWeightGrams / 1000).toLocaleString("pt-PT")} kg`} en={`up to ${(r.maxWeightGrams / 1000).toLocaleString("en-IE")} kg`} /></td>
                        <td className="is-num">{euros(r.costCents)}</td>
                        <td>
                          <form action={deleteShippingRate}>
                            <input type="hidden" name="id" value={r.id} />
                            <ConfirmButton className="shop-link-button" message={<T pt="Apagar este escalão de portes?" en="Delete this shipping bracket?" />} confirmLabel={<T pt="Apagar" en="Delete" />}>
                              <T pt="Apagar" en="Delete" />
                            </ConfirmButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ))}
          <h3 style={{ fontSize: "1.2rem", margin: "1rem 0 0.5rem" }}><T pt="Adicionar ou corrigir escalão" en="Add or correct a bracket" /></h3>
          <form action={saveShippingRate} className="admin-inline">
            <div className="shop-field">
              <label htmlFor="zone"><T pt="Zona" en="Zone" /></label>
              <select id="zone" name="zone">
                {ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    <Msg text={SHIPPING_ZONE[zone]} />
                  </option>
                ))}
              </select>
            </div>
            <div className="shop-field">
              <label htmlFor="maxWeightGrams"><T pt="Peso máximo (g)" en="Maximum weight (g)" /></label>
              <input id="maxWeightGrams" name="maxWeightGrams" type="number" min={1} required />
            </div>
            <div className="shop-field">
              <label htmlFor="cost"><T pt="Custo (€)" en="Cost (€)" /></label>
              <input id="cost" name="cost" inputMode="decimal" required />
            </div>
            <ConfirmButton className="shop-button is-outline" message={<T pt="Guardar este escalão de portes? Aplica-se logo às encomendas novas." en="Save this shipping bracket? It applies to new orders straight away." />}>
              <T pt="Guardar" en="Save" />
            </ConfirmButton>
          </form>
        </section>

        <section className="shop-section">
          <h2><T pt="Regras gerais" en="General rules" /></h2>
          <form action={saveShippingSettings} className="shop-form">
            <div className="shop-field">
              <label htmlFor="extraPerKg"><T pt="Suplemento por kg acima do último escalão (€)" en="Surcharge per kg above the last bracket (€)" /></label>
              <input id="extraPerKg" name="extraPerKg" inputMode="decimal" defaultValue={centsToInput(extra)} required />
            </div>
            <div className="shop-field">
              <label htmlFor="fallbackCost"><T pt="Custo único sem escalões (€)" en="Flat cost without brackets (€)" /></label>
              <input id="fallbackCost" name="fallbackCost" inputMode="decimal" defaultValue={centsToInput(fallback)} required />
              <p className="shop-hint"><T pt="Só é usado numa zona sem nenhum escalão." en="Only used in a zone with no brackets." /></p>
            </div>
            {free.map(([zone, cents]) => (
              <div className="shop-field" key={zone}>
                <label htmlFor={`free${zone}`}><T pt={`Envio grátis a partir de · $<Msg text={SHIPPING_ZONE[zone]} /> (€)`} en={`Free shipping from · ${SHIPPING_ZONE[zone].en} (€)`} /></label>
                <LocalizedInput id={`free${zone}`} name={`free${zone}`} inputMode="decimal" defaultValue={cents ? centsToInput(cents) : ""} placeholder={{ pt: "vazio = nunca", en: "empty = never" }} />
              </div>
            ))}
            <div>
              <ConfirmButton message={<T pt="Guardar as definições de portes? Aplicam-se logo às encomendas novas." en="Save the shipping settings? They apply to new orders straight away." />}>
                <T pt="Guardar" en="Save" />
              </ConfirmButton>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
