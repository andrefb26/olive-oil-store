import { StepArt, type ProcessStep } from "./step-shell";

export const harvestStep: ProcessStep = {
  title: { pt: "Colheita", en: "Harvest" },
  heading: {
    pt: "Tudo começa na oliveira.",
    en: "It all starts with the olive tree.",
  },
  body: {
    pt: [
      "Em outubro ou novembro, começa o tempo da apanha. Por todo o Norte de Portugal, os produtores preparam as redes e o equipamento para colher a azeitona que chega ao nosso lagar. O início da colheita varia de olival para olival, conforme a maturação do fruto e as condições meteorológicas de cada ano.",
      "No terreno, convivem diferentes formas de trabalhar. Nos olivais mais pequenos, continua a ser comum o uso de varas para varejar os ramos, mantendo uma prática que atravessa gerações. Nos olivais maiores, um abanador acoplado ao trator sacode o tronco e facilita a apanha. Em todos eles, estendem-se redes no chão, debaixo das oliveiras, para recolher a azeitona à medida que cai.",
      "É destes olivais que vem a azeitona que recebemos.",
    ],
    en: [
      "In October or November, the olive harvest begins. Across northern Portugal, growers prepare their nets and equipment to gather the olives that reach our mill. The start of the harvest varies from grove to grove, depending on the ripeness of the fruit and the weather conditions each year.",
      "Out in the groves, different ways of working coexist. In smaller groves, growers still commonly use long poles to knock olives from the branches, continuing a practice passed down through generations. In larger groves, a tractor-mounted shaker shakes the trunk and makes harvesting easier. In all of them, nets are spread on the ground beneath the olive trees to catch the olives as they fall.",
      "These are the groves that supply the olives we receive.",
    ],
  },
  Art: () => (
    <StepArt
      src="/images/process/harvest_step2.png"
      brief={{
        pt: "Oliveiras, redes no chão, pessoas com varas ou trator com vibrador de tronco. Caixas de azeitonas prontas para transporte. Aguarela e tinta, sem fundo.",
        en: "Olive trees, nets on the ground, people with poles or a tractor with a trunk shaker. Crates of olives ready for transport. Watercolor and ink, transparent background.",
      }}
    />
  ),
};
