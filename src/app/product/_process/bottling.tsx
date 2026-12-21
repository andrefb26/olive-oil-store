import { StepArt, type ProcessStep } from "./step-shell";

export const bottlingStep: ProcessStep = {
  title: { pt: "Engarrafamento", en: "Bottling" },
  heading: {
    // Non-breaking spaces keep "Conservado no lagar," on one line.
    pt: "Conservado\u00a0no\u00a0lagar, pronto a levar.",
    en: "Stored at our mill, ready to take home.",
  },
  body: {
    pt: [
      "A nossa campanha decorre nas semanas que antecedem o Natal, durante cerca de um mês e meio. O azeite produzido fica guardado em grandes depósitos de aço inoxidável, onde se conserva para abastecer os nossos clientes ao longo do ano.",
      "O enchimento é feito no momento da compra, quando cada cliente nos visita no lagar. Retiramos o azeite diretamente do depósito e enchemos a embalagem na sua presença. Assim, o azeite permanece armazenado até ao momento de o levar consigo.",
      "Disponibilizamos três tamanhos, todos com o nosso azeite virgem: a garrafa de 0,75 L e as embalagens de 2 L e 5 L.",
    ],
    en: [
      "Our production season takes place in the weeks leading up to Christmas and lasts around a month and a half. The olive oil we produce is kept in large stainless-steel tanks, where it is stored to supply our customers throughout the year.",
      "We fill each container at the time of purchase, when customers visit our mill. We draw the olive oil directly from the tank and fill the container in their presence. This way, the oil stays in storage until it is time to take it home.",
      "We offer three sizes, all with our virgin olive oil: the 0.75 L bottle and the 2 L and 5 L containers.",
    ],
  },
  Art: () => (
    <StepArt
      src="/images/process/bottling_step5.png"
      // Shift left so the tanks and the fade stay clear of the text.
      pull={8}
      brief={{
        pt: "Grandes depósitos cilíndricos de inox e linha de enchimento, fecho e rotulagem. Respeitar as embalagens reais. Aguarela, sem fundo.",
        en: "Large cylindrical stainless-steel tanks and a filling, sealing and labelling line. Match the actual packaging. Watercolor, transparent background.",
      }}
    />
  ),
};
