"use client";

import { useRef, useState } from "react";
import {
  LazyMotion,
  domAnimation,
  m,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { T, useLang } from "@/components/lang-provider";
import { PostcardFace } from "@/components/postcard-face";
import { usePostcardGesture } from "@/hooks/use-postcard-gesture";

export type PileCardData = {
  src: string;
  /** Describes the photo; screen readers read it as the alt text. */
  label: { pt: string; en: string };
  /** A few words on the bottom strip of the card. */
  caption: { pt: string; en: string };
};

type Props = {
  /** Shown on the stamp and postmark. Leave out for photos of mixed years. */
  year?: string;
  cards: PileCardData[];
  /** The next/image sizes value for the photos. See PostcardFace. */
  photoSizes: string;
};

// Resting offsets; a pile with more cards reuses them in turn.
const OFFSETS = [
  { x: 0, y: 0, rotate: 0.5 },
  { x: 4, y: -2, rotate: -2.5 },
  { x: -3, y: -3, rotate: 1.8 },
  { x: 5, y: -5, rotate: -1.2 },
  { x: -2, y: -7, rotate: 2.2 },
];

export function PostcardPile({ year, cards, photoSizes }: Props) {
  const { t } = useLang();
  // Card indexes from back to front; the last one is on top, so the first
  // card starts on top.
  const [order, setOrder] = useState(() => cards.map((_, i) => i).reverse());
  const topIdx = order[order.length - 1];

  const sendToBack = () =>
    setOrder((prev) => [prev[prev.length - 1], ...prev.slice(0, -1)]);

  // The pile rises and scales up as it scrolls into view, and reverses on the
  // way back. It does not tilt, so the stack stays flat.
  const sceneRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sceneRef,
    // Finished when the card's top edge is 65% down the screen, before the
    // milestone is centred on screen.
    offset: ["start end", "start 65%"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [100, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.88, 1]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <m.div
          ref={sceneRef}
          className="postcard-pile-scene"
          style={{ perspective: 800 }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
        >
          <m.div
            className="postcard-pile"
            style={
              reduceMotion
                ? undefined
                : { y, scale, transformOrigin: "center bottom" }
            }
            role="group"
            aria-label={t("Fotografias", "Photographs")}
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.08, delayChildren: 0.05 },
              },
            }}
          >
            {/* Keyboard and screen reader control. A button role on the whole pile
                would hide the photos' alt text, so the pile stays a group and
                shows the focus ring for this button (globals.css). */}
            <button type="button" className="pile-next sr-only" onClick={sendToBack}>
              {t("Ver a fotografia seguinte", "Show the next photograph")}
            </button>
            {order.map((cardIdx, stackPos) => (
              <PileCard
                key={cardIdx}
                card={cards[cardIdx]}
                year={year}
                offset={OFFSETS[cardIdx % OFFSETS.length]}
                zIndex={stackPos + 1}
                isTop={cardIdx === topIdx}
                onFling={sendToBack}
                photoSizes={photoSizes}
              />
            ))}
          </m.div>

          <m.div
            className="pile-footer"
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { delay: 0.5, duration: 0.4 } },
            }}
          >
            <span className="pile-counter" aria-live="polite">
              {topIdx + 1} / {cards.length}
            </span>
            <span className="pile-sep">·</span>
            <span className="pile-hint">
              <T pt="Toque para explorar" en="Tap to Explore" />
            </span>
          </m.div>
        </m.div>
      </MotionConfig>
    </LazyMotion>
  );
}

function PileCard({
  card,
  year,
  offset,
  zIndex,
  isTop,
  onFling,
  photoSizes,
}: {
  card: PileCardData;
  year?: string;
  offset: { x: number; y: number; rotate: number };
  zIndex: number;
  isTop: boolean;
  onFling: () => void;
  photoSizes: string;
}) {
  const { t } = useLang();
  const { ref, style } = usePostcardGesture({ onFling, enabled: isTop });

  return (
    <m.div
      className="pile-card-slot"
      style={{ zIndex, transformOrigin: "center bottom" }}
      // Screen readers read only the photo on top.
      aria-hidden={!isTop}
      variants={{
        hidden: {
          y: 120,
          opacity: 0,
          rotateX: 30,
          rotate: offset.rotate * 3,
        },
        visible: {
          x: offset.x,
          y: offset.y,
          opacity: 1,
          rotateX: 0,
          rotate: offset.rotate,
          transition: {
            type: "spring",
            stiffness: 180,
            damping: 20,
            mass: 1.2,
          },
        },
      }}
    >
      <m.div ref={ref} className="pile-card" style={style}>
        <PostcardFace
          year={year}
          label={<T pt={card.label.pt} en={card.label.en} />}
          photo={{ src: card.src, alt: t(card.label.pt, card.label.en) }}
          caption={<T pt={card.caption.pt} en={card.caption.en} />}
          photoSizes={photoSizes}
        />
      </m.div>
    </m.div>
  );
}
