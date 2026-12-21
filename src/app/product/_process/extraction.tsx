import { StepArt, type ProcessStep } from "./step-shell";

export const extractionStep: ProcessStep = {
  title: { pt: "Extração", en: "Extraction" },
  heading: {
    pt: "Da azeitona ao azeite.",
    en: "From olives to olive oil.",
  },
  body: {
    pt: [
      "Depois de limpa, a azeitona é moída até formar uma pasta, composta pela polpa, pela pele e pelo caroço triturado. Segue-se a batedura, em que a pasta é misturada lentamente para reunir as pequenas gotas de azeite e facilitar a extração. O controlo do tempo e da temperatura ajuda a preservar as suas características.",
      "A pasta passa então por um decantador centrífugo, cuja rotação separa o azeite da água e do bagaço, a parte sólida da azeitona. De seguida, um separador centrífugo remove a água residual e as partículas ainda em suspensão.",
      "O azeite assim obtido, exclusivamente por processos mecânicos, segue para depósitos de aço inoxidável, onde fica armazenado até ao engarrafamento.",
    ],
    en: [
      "Once cleaned, the olives are crushed into a paste made up of the flesh, skin and crushed stones. Next comes malaxation, during which the paste is slowly mixed to bring the small droplets of oil together and make extraction easier. Controlling the time and temperature helps preserve the characteristics of the oil.",
      "The paste then passes through a centrifugal decanter, whose rotation separates the oil from the water and pomace, the solid remains of the olives. A centrifugal separator then removes residual water and particles still in suspension.",
      "The olive oil obtained through these mechanical processes alone is transferred to stainless-steel tanks, where it is stored until bottling.",
    ],
  },
  Art: () => (
    <StepArt
      src="/images/process/extraction_step.png"
      brief={{
        pt: "Interior do lagar: moinho com azeitonas a entrar e pasta a sair, cubas de malaxagem, decanter com saídas de bagaço e azeite, separador centrífugo e depósitos de inox. Destacar o azeite dourado. Aguarela, sem fundo.",
        en: "Inside the mill: a crusher with olives going in and paste coming out, malaxation tanks, a decanter with pomace and oil outlets, a centrifugal separator and stainless-steel storage tanks. Highlight the golden oil. Watercolor, transparent background.",
      }}
    />
  ),
};
