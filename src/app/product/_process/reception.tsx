import { StepArt, type ProcessStep } from "./step-shell";

export const receptionStep: ProcessStep = {
  title: { pt: "Receção", en: "Reception" },
  heading: {
    pt: "Receber, selecionar e preparar.",
    en: "Receive, select and prepare.",
  },
  body: {
    pt: [
      "Durante a campanha, o nosso lagar recebe pequenos produtores do Norte, num trabalho que se estende por várias semanas. Transformamos a sua azeitona em azeite, com a possibilidade de pagar o serviço em dinheiro ou com parte do azeite produzido. A esta atividade local junta-se a produção do nosso próprio azeite, elaborado sobretudo com azeitona de Trás-os-Montes, que complementa a azeitona da nossa região.",
      "A preparação começa com uma seleção rigorosa. Retiramos as folhas e os pequenos ramos que acompanham a colheita e lavamos o fruto para remover todas as impurezas. A qualidade do azeite assenta nesta etapa.",
      "É também na diversidade da azeitona que encontramos o equilíbrio do nosso azeite. Ao combinar sabores de diferentes origens, atingimos a suavidade e a consistência que mantemos desde a nossa fundação.",
    ],
    en: [
      "Throughout the harvest season, our mill welcomes small growers from the North over a period of several weeks. We turn their olives into oil, offering the option to pay for the service in cash or with a share of the oil produced. Alongside this service to local growers, we produce our own olive oil, made primarily from olives from Trás-os-Montes, complemented by olives from our region.",
      "Preparation begins with a rigorous selection process. We remove the leaves and small twigs that accompany the harvest, then wash the fruit to remove all impurities. The quality of our olive oil begins at this stage.",
      "The diversity of the olives also brings balance to our olive oil. By combining flavours from different origins, we achieve the smoothness and consistency we have maintained since our mill was founded.",
    ],
  },
  Art: () => (
    <StepArt
      src="/images/process/reception_step2.png"
      // Shift left so the trucks clear the fade.
      pull={8}
      brief={{
        pt: "Camião a descarregar numa moega, passadeiras, ventiladores a separar folhas e jatos de água. Aguarela de equipamento real, sem fundo.",
        en: "Truck unloading into a hopper, conveyors, fans separating leaves and water jets. Watercolor of the actual equipment, transparent background.",
      }}
    />
  ),
};
