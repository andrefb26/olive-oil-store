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
      <AdminHeader title="Portes" current="/admin/settings" isAdmin />
      <Flash query={query} />
      <p className="shop-lead">
        Os portes são calculados pelo peso total da encomenda. Só entregamos em Portugal continental; os códigos
        postais da Madeira e dos Açores (9000–9999) são recusados no checkout. Os valores são com IVA e só afetam encomendas novas.
      </p>

      <div className="shop-grid">
        <section className="shop-section">
          <h2>Escalões por peso</h2>
          {ZONES.map((zone) => (
            <div key={zone} style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "1.2rem", marginBottom: "0.5rem" }}>{SHIPPING_ZONE[zone].pt}</h3>
              <table className="shop-table">
                <tbody>
                  {rates
                    .filter((r) => r.zone === zone)
                    .map((r) => (
                      <tr key={r.id}>
                        <td>até {(r.maxWeightGrams / 1000).toLocaleString("pt-PT")} kg</td>
                        <td className="is-num">{euros(r.costCents)}</td>
                        <td>
                          <form action={deleteShippingRate}>
                            <input type="hidden" name="id" value={r.id} />
                            <ConfirmButton className="shop-link-button" message="Apagar este escalão de portes?" confirmLabel="Apagar">
                              Apagar
                            </ConfirmButton>
                          </form>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ))}
          <h3 style={{ fontSize: "1.2rem", margin: "1rem 0 0.5rem" }}>Adicionar ou corrigir escalão</h3>
          <form action={saveShippingRate} className="admin-inline">
            <div className="shop-field">
              <label htmlFor="zone">Zona</label>
              <select id="zone" name="zone">
                {ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {SHIPPING_ZONE[zone].pt}
                  </option>
                ))}
              </select>
            </div>
            <div className="shop-field">
              <label htmlFor="maxWeightGrams">Peso máximo (g)</label>
              <input id="maxWeightGrams" name="maxWeightGrams" type="number" min={1} required />
            </div>
            <div className="shop-field">
              <label htmlFor="cost">Custo (€)</label>
              <input id="cost" name="cost" inputMode="decimal" required />
            </div>
            <ConfirmButton className="shop-button is-outline" message="Guardar este escalão de portes? Aplica-se logo às encomendas novas.">
              Guardar
            </ConfirmButton>
          </form>
        </section>

        <section className="shop-section">
          <h2>Regras gerais</h2>
          <form action={saveShippingSettings} className="shop-form">
            <div className="shop-field">
              <label htmlFor="extraPerKg">Suplemento por kg acima do último escalão (€)</label>
              <input id="extraPerKg" name="extraPerKg" inputMode="decimal" defaultValue={centsToInput(extra)} required />
            </div>
            <div className="shop-field">
              <label htmlFor="fallbackCost">Custo único sem escalões (€)</label>
              <input id="fallbackCost" name="fallbackCost" inputMode="decimal" defaultValue={centsToInput(fallback)} required />
              <p className="shop-hint">Só é usado numa zona sem nenhum escalão.</p>
            </div>
            {free.map(([zone, cents]) => (
              <div className="shop-field" key={zone}>
                <label htmlFor={`free${zone}`}>Envio grátis a partir de · {SHIPPING_ZONE[zone].pt} (€)</label>
                <input id={`free${zone}`} name={`free${zone}`} inputMode="decimal" defaultValue={cents ? centsToInput(cents) : ""} placeholder="vazio = nunca" />
              </div>
            ))}
            <div>
              <ConfirmButton message="Guardar as definições de portes? Aplicam-se logo às encomendas novas.">
                Guardar
              </ConfirmButton>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
