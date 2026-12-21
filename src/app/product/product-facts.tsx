import { T } from "@/components/lang-provider";

// Mandatory food information for distance selling (Reg. (EU) 1169/2011,
// art. 14), copied from the 0.75 L back label (LAC-contrarotulo-0,75L-VF,
// 27/11/2026). The 2 L and 5 L labels are the same except the volume. Best-before date and lot
// vary by filling, so they are on the container, not here.

const NUTRITION: [string, string, string][] = [
  ["Energia", "Energy", "3697 kJ / 899 kcal"],
  ["Lípidos", "Fat", "99 g"],
  ["dos quais saturados", "of which saturates", "16 g"],
  ["monoinsaturados", "monounsaturates", "73 g"],
  ["polinsaturados", "polyunsaturates", "10 g"],
  ["Hidratos de carbono", "Carbohydrate", "0 g"],
  ["dos quais açúcares", "of which sugars", "0 g"],
  ["Proteínas", "Protein", "0 g"],
  ["Sal", "Salt", "0 g"],
];

export function ProductFacts({ size, enSize }: { size: string; enSize: string }) {
  return (
    <details className="oil-facts">
      <summary>
        <T pt="Informação do produto" en="Product information" />
      </summary>
      <p>
        <T
          pt={`Azeite virgem: azeite obtido diretamente de azeitonas, unicamente por processos mecânicos. Origem: Portugal. Quantidade líquida: ${size}.`}
          en={`Virgin olive oil: olive oil obtained directly from olives and solely by mechanical means. Origin: Portugal. Net quantity: ${enSize}.`}
        />
      </p>
      <table>
        <caption>
          <T pt="Declaração nutricional por 100 ml" en="Nutrition declaration per 100 ml" />
        </caption>
        <tbody>
          {NUTRITION.map(([pt, en, value]) => (
            <tr key={en}>
              <th scope="row">
                <T pt={pt} en={en} />
              </th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <T
          pt="Acidez máxima ≤ 2,0%. Índice de peróxidos ≤ 20,0 meq O₂/kg. Ceras ≤ 150 mg/kg. K232 ≤ 2,60. K268 ≤ 0,25. ΔK ≤ 0,01."
          en="Maximum acidity ≤ 2.0%. Peroxide value ≤ 20.0 meq O₂/kg. Waxes ≤ 150 mg/kg. K232 ≤ 2.60. K268 ≤ 0.25. ΔK ≤ 0.01."
        />
      </p>
      <p>
        <T
          pt="Conservar ao abrigo do calor e da luz. Pode apresentar turvação e depósito. Data de consumo preferencial e lote: ver a embalagem."
          en="Store away from heat and light. May show cloudiness and sediment. Best-before date and lot: see the container."
        />
      </p>
      <p>
        <T
          pt="Produzido e engarrafado por: Maria Exemplo da Silva, Rua do Exemplo, n.º 1, 0000-000 Vale Verde, Vila Exemplo."
          en="Produced and bottled by: Maria Exemplo da Silva, Rua do Exemplo, n.º 1, 0000-000 Vale Verde, Vila Exemplo, Portugal."
        />
      </p>
    </details>
  );
}
