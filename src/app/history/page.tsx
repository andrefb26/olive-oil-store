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

// Postcard photos on the timeline. The photos are drawn a little wider than
// their box (object-fit: cover), so this keeps the base widths (90vw, then
// 40vw) up to 1725px instead of adding bytes. Wider, the drawn width stays
// near 690px. Check: bun run check:images
const TIMELINE_PHOTO_SIZES =
  "(max-width: 990px) 90vw, (max-width: 1725px) 40vw, 690px";

const TIMELINE: TimelineEntry[] = [
  {
    year: "1985",
    title: { pt: "O início do Lagar", en: "The beginning of the mill" },
    body: {
      pt: "Texto de demonstração. Num pequeno pavilhão, no lugar do Outeiro, começou a produzir-se azeite com a ajuda das pessoas da terra. Esta página é um exemplo: o conteúdo real foi substituído.",
      en: "Demo text. In a small building, a family began making olive oil with the help of local people. This page is an example: the real content has been replaced.",
    },
    postcard: {
      tint: "oklch(82% 0.06 70)",
      tintAlt: "oklch(72% 0.08 55)",
      tilt: 2,
      vintage: 1,
      photo: {
        src: "/images/history/2004-founder-press.jpg",
        alt: { pt: "Imagem de demonstração", en: "Demo image" },
      },
      caption: { pt: "O fundador (imagem de demonstração)", en: "The founder (demo image)" },
    },
  },
  {
    year: "2004",
    title: {
      pt: "O Lagar das prensas e cordas",
      en: "The mill of presses and ropes",
    },
    body: {
      pt: "Texto de demonstração. Parte do trabalho ainda se fazia à mão: a massa era espalhada em capachos de corda e levada às prensas hidráulicas antes de passar pela centrifugadora.",
      en: "Demo text. Much of the work was still done by hand: the paste was spread on rope mats and taken to hydraulic presses before going through the centrifuge.",
    },
    pile: [
      {
        src: "/images/history/2004-batedeira.jpg",
        caption: { pt: "A batedeira", en: "The mixer" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
      },
      {
        src: "/images/history/2004-carrinho-capachos.jpg",
        caption: { pt: "Os capachos", en: "The rope mats" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
      },
      {
        src: "/images/history/2004-centrifugadora.jpg",
        caption: { pt: "A centrifugadora", en: "The centrifuge" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
      },
    ],
  },
  {
    year: "2025",
    title: { pt: "O lagar de hoje", en: "The mill today" },
    body: {
      pt: "Texto de demonstração. Hoje o processo é totalmente mecanizado, mas na essência é o mesmo: lavagem, moagem, batedeira e separação do azeite.",
      en: "Demo text. Today the process is fully mechanised, but at its heart it is the same: washing, grinding, mixing and separating the oil.",
    },
    pile: [
      {
        src: "/images/history/2025-rececao-azeitona.jpg",
        caption: { pt: "A chegada da azeitona", en: "The olives arrive" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
      },
      {
        src: "/images/history/2025-batedeira.jpg",
        caption: { pt: "A batedeira", en: "The mixer" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
      },
      {
        src: "/images/history/2025-enchimento.jpg",
        caption: { pt: "Pronto a engarrafar", en: "Ready to bottle" },
        label: { pt: "Imagem de demonstração", en: "Demo image" },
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
              pt="Texto de demonstração: a história de um lagar familiar do Norte de Portugal, desde a fundação até hoje."
              en="Demo text: the story of a family olive mill in the north of Portugal, from its founding to today."
            />
          </p>
        </div>
        <Image
          src="/images/history/casa_souto.png"
          alt="Demo image"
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
