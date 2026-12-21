import type { Metadata } from "next";
import { LocalizedMetadata } from "@/components/localized-metadata";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";
import type { ReactNode } from "react";
import Image from "next/image";
import { T } from "@/components/lang-provider";
import { Reveal } from "@/components/reveal";
import { PostcardReveal } from "@/components/postcard-reveal";
import { PostcardPile, type PileCardData } from "@/components/postcard-pile";
import { WcSplash } from "@/components/wc-sketch";
import { Timeline } from "@/components/timeline";
import "./history.css";

export const metadata: Metadata = toPageMetadata(pageMetadata.history);

type TimelineEntry = {
  year: string;
  title: { pt: ReactNode; en: ReactNode };
  body: { pt: ReactNode; en: ReactNode };
  postcard?: {
    tint: string;
    tintAlt: string;
    /** Lean in degrees. The card always leans toward the timeline. */
    tilt: number;
    vintage: number;
    photo?: { src: string; alt: { pt: string; en: string } };
    caption?: { pt: string; en: string };
  };
  pile?: PileCardData[];
  /** Source of the text and photos, shown on its own line below the text. */
  credit?: {
    href: string;
    text: { pt: string; en: string };
  };
};

const SETE_JORNAL_URL =
  "https://setejornal.pt/revisitacao-das-memorias-da-velha-fabrica-do-azeite-novo/";

const NOTICIAS_BARROSELAS_URL =
  "https://www.facebook.com/jornalnoticiasdebarroselas/posts/1470296321770431";

// Postcard photos on the timeline. The photos are drawn a little wider than
// their box (object-fit: cover), so this keeps the base widths (90vw, then
// 40vw) up to 1725px instead of adding bytes. Wider, the drawn width stays
// near 690px. Check: bun run check:images
const TIMELINE_PHOTO_SIZES =
  "(max-width: 990px) 90vw, (max-width: 1725px) 40vw, 690px";

const TIMELINE: TimelineEntry[] = [
  {
    year: "1971",
    title: { pt: "O início do Lagar", en: "The beginning of the mill" },
    body: {
      pt: "Foi num pequeno pavilhão branco, no lugar do Souto, em Cossourado, que Fernando Esteves Baptista (1937–2016) começou a produzir azeite em 1971. Nessa primeira campanha, contou com a ajuda das pessoas da terra e seguindo os métodos da altura produziu os primeiros litros de azeite.",
      en: "It was in a small white building, in Souto, Cossourado, that Fernando Esteves Baptista (1937–2016) began making olive oil in 1971. In that first season, he had the help of local people and, following the methods of the time, made his first litres of olive oil.",
    },
    postcard: {
      tint: "oklch(82% 0.06 70)",
      tintAlt: "oklch(72% 0.08 55)",
      tilt: 2,
      vintage: 1,
      photo: {
        src: "/images/history/2004-fernando-baptista-prensa.jpg",
        alt: {
          pt: "Fernando Baptista, o fundador, sorri junto à prensa do lagar",
          en: "Fernando Baptista, the founder, smiles beside the mill's press",
        },
      },
      caption: {
        pt: "Fernando Baptista, o Fundador",
        en: "Fernando Baptista, the Founder",
      },
    },
  },
  {
    year: "2004",
    title: {
      pt: "O Lagar das prensas e cordas",
      en: "The mill of presses and ropes",
    },
    body: {
      pt: (
        <>
          Em 2004, cada «lagarada» levava cerca de três horas, e boa parte do
          trabalho ainda se fazia à mão. Depois de lavada e moída a azeitona,
          espalhava-se a massa nos capachos, discos de corda que se empilhavam
          para levar às prensas hidráulicas. O líquido repousava nas «tarefas»
          antes de passar pela centrifugadora, que retirava as últimas
          impurezas. Era só neste último passo, que se via o azeite já limpo, e
          que o lagareiro descrevia como «a fase mais bonita de todo o
          processo».
        </>
      ),
      en: (
        <>
          In 2004, each batch took about three hours, and much of the work was
          still done by hand. Once the olives were washed and ground, the paste
          was spread on round rope mats, which were stacked and taken to the
          hydraulic presses. The liquid rested in metal vats before it went
          through the centrifuge, which removed the last impurities. Only at
          this last step could you see the clean olive oil, a step the miller
          called «the most beautiful stage of the whole process».
        </>
      ),
    },
    credit: {
      href: SETE_JORNAL_URL,
      text: {
        pt: "Reportagem e fotografias: Paulo Vila, SETE Jornal",
        en: "Report and photographs: Paulo Vila, SETE Jornal (in Portuguese)",
      },
    },
    pile: [
      {
        src: "/images/history/2004-carrinho-capachos.jpg",
        caption: {
          pt: "Os capachos a caminho da prensa",
          en: "The mats on their way to the press",
        },
        label: {
          pt: "Dois homens empurram o carrinho de capachos para a prensa",
          en: "Two men push the cart of pressing mats to the press",
        },
      },
      {
        src: "/images/history/2004-batedeira.jpg",
        caption: {
          pt: "A massa de azeitona na batedeira",
          en: "Olive paste in the mixer",
        },
        label: {
          pt: "Um trabalhador junto à batedeira que mistura a massa de azeitona",
          en: "A worker beside the mixer that stirs the olive paste",
        },
      },
      {
        src: "/images/history/2004-centrifugadora.jpg",
        caption: {
          pt: "Junto à centrifugadora",
          en: "At the centrifuge",
        },
        label: {
          pt: "O lagareiro controla a centrifugadora, com as prensas ao fundo",
          en: "The miller works the centrifuge, with the presses behind",
        },
      },
      {
        src: "/images/history/2004-desencapachamento.jpg",
        caption: {
          pt: "A limpeza dos capachos",
          en: "Cleaning the mats",
        },
        label: {
          pt: "Três homens na máquina que limpa os capachos",
          en: "Three men at the machine that cleans the pressing mats",
        },
      },
    ],
  },
  {
    year: "2021",
    title: { pt: "50 anos do Lagar", en: "50 years of the mill" },
    body: {
      pt: "Em 2021, juntámos a família, os amigos e os vizinhos para festejar os 50 anos. Entre os presentes estavam muitas das pessoas que fizeram parte desta história ao longo das décadas. Houve um almoço partilhado e um brinde, com a Rádio Barcelos a acompanhar a celebração em direto. Por um dia, foi o aniversário de meio século que nos reuniu à porta do Lagar.",
      en: "In 2021, we brought together family, friends and neighbours to celebrate 50 years. Among them were many of the people who have been part of this story over the decades. There was a shared lunch and a toast, and Rádio Barcelos covered the celebration live. For one day, it was the half-century anniversary that brought us together at the door of the mill.",
    },
    pile: [
      {
        src: "/images/history/celebracao-50-anos.jpg",
        caption: {
          pt: "Celebrando os 50 anos do Lagar",
          en: "Celebrating 50 years of the mill",
        },
        label: {
          pt: "A família e os amigos na celebração dos 50 anos",
          en: "Family and friends at the 50th anniversary",
        },
      },
      {
        src: "/images/history/missa-capela-souto.jpg",
        caption: {
          pt: "Missa de celebração na capela do Souto",
          en: "Celebration mass at the Souto chapel",
        },
        label: {
          pt: "Missa de celebração na capela do Souto",
          en: "Celebration mass at the Souto chapel",
        },
      },
      {
        src: "/images/history/amigos-familia-vizinhos.jpg",
        caption: {
          pt: "Amigos, família e vizinhos",
          en: "Friends, family and neighbours",
        },
        label: {
          pt: "Amigos, família e vizinhos à porta do lagar",
          en: "Friends, family and neighbours at the door of the mill",
        },
      },
      {
        src: "/images/history/inauguracao-nova-entrada.jpg",
        caption: {
          pt: "Inaugurando a nova entrada",
          en: "Opening the new entrance",
        },
        label: {
          pt: "A inauguração da nova entrada, com a Rádio Barcelos em direto",
          en: "Opening the new entrance, live on Rádio Barcelos",
        },
      },
      {
        src: "/images/history/nova-placa-lagar.jpg",
        caption: { pt: "A nova placa do Lagar", en: "The mill's new sign" },
        label: {
          pt: "A nova placa do lagar, fundado em 1971",
          en: "The mill's new sign, founded in 1971",
        },
      },
      {
        src: "/images/history/radio-barcelos-direto.jpg",
        caption: {
          pt: "Em direto na Rádio Barcelos",
          en: "Live on Rádio Barcelos",
        },
        label: {
          pt: "Uma emissão de rádio em direto no lagar",
          en: "A live radio broadcast at the mill",
        },
      },
      {
        src: "/images/history/familia-e-amigos.jpg",
        caption: { pt: "Com família e amigos", en: "With family and friends" },
        label: {
          pt: "A família reunida no lagar",
          en: "The family together at the mill",
        },
      },
      {
        src: "/images/history/colaboradores-lagar.jpg",
        caption: {
          pt: "Com colaboradores do Lagar",
          en: "With the mill's team",
        },
        label: {
          pt: "Colaboradores do lagar em frente à nova placa",
          en: "The mill's team in front of the new sign",
        },
      },
      {
        src: "/images/history/cuba-azeite.jpg",
        caption: { pt: "Azeite tirado da cuba", en: "Oil drawn from the tank" },
        label: {
          pt: "Azeite tirado da cuba de inox para um cliente",
          en: "Olive oil drawn from a stainless steel tank for a customer",
        },
      },
      {
        src: "/images/history/brinde-amigos-familia.jpg",
        caption: {
          pt: "Um brinde entre amigos e família",
          en: "A toast with friends and family",
        },
        label: {
          pt: "Amigos e família brindam dentro do lagar",
          en: "Friends and family raise their cups inside the mill",
        },
      },
      {
        src: "/images/history/almoco-partilhado.jpg",
        caption: {
          pt: "O almoço partilhado da celebração",
          en: "The shared celebration lunch",
        },
        label: {
          pt: "O almoço partilhado da celebração, à entrada do lagar",
          en: "The shared celebration lunch at the mill entrance",
        },
      },
      {
        src: "/images/history/azeite-servido.jpg",
        caption: {
          pt: "Azeite acabado de servir",
          en: "Freshly poured olive oil",
        },
        label: {
          pt: "Azeite vertido para o recipiente de um cliente",
          en: "Olive oil poured into a customer's container",
        },
      },
    ],
  },
  {
    year: "2025",
    title: { pt: "O lagar de hoje", en: "The mill today" },
    body: {
      pt: (
        <>
          Aos dias de hoje, o cenário é diferente. Encontra-se outras máquinas e
          outras pessoas, um processo totalmente mecanizado, mas na sua essência
          o mesmo: depois da limpeza e lavagem, a azeitona segue para a moagem e
          para a batedeira. O decantador centrífugo separa o azeite da água e do
          bagaço, e o separador retira as últimas impurezas.
          <br />
          Mudou a forma de trabalhar, mas o lagar continua a marcar o início do
          inverno para muita gente. Uns chegam com azeitona, outros simplesmente
          vêm comprar azeite. Para muitos, esta visita já é quase uma tradição,
          feita com a vontade de provar o azeite novo nas suas ceias de Natal.
        </>
      ),
      en: (
        <>
          Today, the scene is different. There are other machines and other
          people, and the process is fully mechanised, but at its heart it is
          the same: after cleaning and washing, the olives go to the mill and
          the mixer. The centrifugal decanter separates the oil from the water
          and the pomace, and the separator removes the last impurities.
          <br />
          The way we work has changed, but the mill still marks the start of
          winter for many people. Some arrive with olives, others come to buy
          olive oil. For many, this visit is almost a tradition, made with the
          wish to taste the new olive oil at their Christmas Eve suppers.
        </>
      ),
    },
    credit: {
      href: NOTICIAS_BARROSELAS_URL,
      text: {
        pt: "Reportagem e fotografias: Notícias de Barroselas",
        en: "Report and photographs: Notícias de Barroselas (in Portuguese)",
      },
    },
    pile: [
      {
        src: "/images/history/2025-rececao-azeitona.jpg",
        caption: { pt: "A chegada da azeitona", en: "The olives arrive" },
        label: {
          pt: "Produtores despejam sacos de azeitona na grelha de receção do lagar",
          en: "Producers empty sacks of olives onto the mill's intake grate",
        },
      },
      {
        src: "/images/history/2025-lavagem.jpg",
        caption: { pt: "Limpeza e lavagem", en: "Cleaning and washing" },
        label: {
          pt: "A azeitona lavada sobe pelo tapete até à moagem",
          en: "The washed olives travel up the conveyor to the mill",
        },
      },
      {
        src: "/images/history/2025-batedeira.jpg",
        caption: { pt: "A batedeira", en: "The mixer" },
        label: {
          pt: "Um trabalhador verifica a batedeira, onde a massa de azeitona é misturada",
          en: "A worker checks the mixer, where the olive paste is stirred",
        },
      },
      {
        src: "/images/history/2025-separador-centrifugo.jpg",
        caption: {
          pt: "O separador centrífugo",
          en: "The centrifugal separator",
        },
        label: {
          pt: "O separador centrífugo, com os depósitos de inox ao fundo",
          en: "The centrifugal separator, with stainless steel tanks behind",
        },
      },
      {
        src: "/images/history/2025-enchimento.jpg",
        caption: { pt: "Pronto a engarrafar", en: "Ready to bottle" },
        label: {
          pt: "Funis e o depósito de onde se enche o azeite dos clientes",
          en: "Funnels and the tank used to fill customers' containers",
        },
      },
      {
        src: "/images/history/2025-venda-azeite.jpg",
        caption: {
          pt: "Azeite pronto para o Natal",
          en: "Olive oil ready for Christmas",
        },
        label: {
          pt: "Garrafões de 5 L e garrafas de 0,75 L à venda no lagar, ao lado de um saco de Natal",
          en: "5 L containers and 0.75 L bottles for sale at the mill, beside a Christmas gift bag",
        },
      },
    ],
  },
];

export default function HistoryPage() {
  return (
    <div className="story-page">
      <LocalizedMetadata metadata={pageMetadata.history} />
      <section
        className="story-intro story-container"
        aria-labelledby="story-title"
      >
        <div className="story-intro-copy">
          <h1 id="story-title">
            <T pt="A história de" en="The story of" />
            <br />
            <em>
              <T pt="uma família." en="a family." />
            </em>
          </h1>
          <p>
            <T
              pt="O Lagar de Azeite de Cossourado nasceu em 1971, fundado por Fernando Baptista na aldeia de Cossourado, Barcelos. O que começou como uma produção familiar para uso próprio cresceu ao longo de cinco décadas para se tornar um dos lagares mais respeitados da região Minhota."
              en="The Lagar de Azeite de Cossourado was founded in 1971 by Fernando Baptista in the village of Cossourado, Barcelos. What began as family production for personal use grew over five decades into one of the region's most respected mills in the Minho Region."
            />
          </p>
        </div>
        <Image
          src="/images/history/casa_souto.png"
          alt="Casa do Souto, Cossourado"
          width={1491}
          height={1055}
          sizes="(max-width: 770px) 86vw, (max-width: 1440px) 54vw, 740px"
          loading="eager"
          fetchPriority="high"
          className="story-intro-art"
        />
      </section>

      {/* TIMELINE */}
      <section id="timeline" className="story-timeline">
        <div className="story-container">
          <Timeline>
            {TIMELINE.map((entry, i) => {
              // The first milestone sits right of the timeline, then sides alternate.
              const right = i % 2 === 0;
              return (
                <Reveal
                  key={entry.year}
                  delay={(right ? 0 : 1) as 0 | 1}
                  className={`timeline-item ${right ? "tl-right" : "tl-left"}`}
                >
                  <div className="tl-content">
                    <div className="tl-year">
                      <span className="tl-bloom-bg" aria-hidden>
                        <WcSplash
                          id={`tl-bloom-${entry.year}`}
                          viewBox="0 0 100 60"
                          seed={i * 7 + 3}
                          scale={6}
                          baseFrequency="0.04 0.06"
                          numOctaves={3}
                          ellipses={[
                            {
                              cx: 52,
                              cy: 30,
                              rx: 44,
                              ry: 22,
                              fill: "oklch(82% 0.10 82)",
                              opacity: 0.55,
                            },
                            {
                              cx: 38,
                              cy: 28,
                              rx: 22,
                              ry: 14,
                              fill: "oklch(72% 0.12 82)",
                              opacity: 0.4,
                            },
                            {
                              cx: 64,
                              cy: 34,
                              rx: 18,
                              ry: 12,
                              fill: "oklch(60% 0.07 135)",
                              opacity: 0.28,
                            },
                          ]}
                        />
                      </span>
                      {entry.year}
                    </div>
                    <h2 className="tl-title">
                      <T pt={entry.title.pt} en={entry.title.en} />
                    </h2>
                    <p className="tl-body">
                      <T pt={entry.body.pt} en={entry.body.en} />
                    </p>
                    {entry.credit && (
                      <p className="tl-credit">
                        <a
                          href={entry.credit.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <T
                            pt={entry.credit.text.pt}
                            en={entry.credit.text.en}
                          />
                        </a>
                      </p>
                    )}
                    {entry.pile ? (
                      <PostcardPile
                        year={entry.year}
                        cards={entry.pile}
                        photoSizes={TIMELINE_PHOTO_SIZES}
                      />
                    ) : entry.postcard ? (
                      <PostcardReveal
                        year={entry.year}
                        tint={entry.postcard.tint}
                        tintAlt={entry.postcard.tintAlt}
                        tilt={
                          right ? -entry.postcard.tilt : entry.postcard.tilt
                        }
                        vintage={entry.postcard.vintage}
                        photo={entry.postcard.photo}
                        caption={entry.postcard.caption}
                        photoSizes={TIMELINE_PHOTO_SIZES}
                      />
                    ) : null}
                  </div>
                  <div className="tl-spacer">
                    <div className="tl-dot" />
                  </div>
                  <div className="tl-empty" />
                </Reveal>
              );
            })}
          </Timeline>
        </div>
      </section>
    </div>
  );
}
