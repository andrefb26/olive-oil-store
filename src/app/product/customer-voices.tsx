"use client";

import { useEffect, useRef, useState } from "react";
import { Quote } from "lucide-react";
import { LazyMotion, domAnimation, m } from "motion/react";
import { useLang } from "@/components/lang-provider";
import { CarouselDots } from "@/components/carousel-dots";
import { useAutoplay } from "./use-autoplay";

/** Time each quote stays on screen before the next one shows. */
const QUOTE_MS = 5000;

// "\n" marks a line break in the quote.
const quotes = [
  {
    pt: "É, sem dúvida alguma, azeite de alta qualidade.\nGrata à família por dar continuidade a esta tradição.",
    en: "Without a doubt, a high-quality olive oil.\nI am grateful to the family for carrying on this tradition.",
    name: "Fernanda",
  },
  {
    pt: "Recomendo-o a toda a gente.\nQuem o prova sabe que é um sabor delicioso. Azeite de Cossourado.",
    en: "I recommend it to everyone.\nAnyone who tries it knows the taste is delicious. Azeite de Cossourado.",
    name: "Manuel",
  },
  {
    pt: "O azeite feito neste lagar até já chegou à Austrália!\nAutêntico ouro líquido!",
    en: "The olive oil made at this mill has even reached Australia!\nTrue liquid gold!",
    name: "Elizabete",
  },
  {
    pt: "O meu azeite de eleição para a Ceia de Natal.\nMuito bom!",
    en: "My olive oil of choice for Christmas Eve dinner.\nVery good!",
    name: "Joaquim",
  },
  {
    pt: "Todos os verões, compro alguns garrafões para levar para França.\nAjuda a matar saudades da nossa terra!",
    en: "Every summer, I buy a few large bottles to take to France.\nIt helps me miss our homeland a little less!",
    name: "Júlia",
  },
];

export function CustomerVoices() {
  const [active, setActive] = useState(0);
  const { t } = useLang();
  // Same pause rules as the process and uses sections (see use-autoplay.ts).
  const { autoplay, running, rootProps, pauseOnHover, reduceMotion } =
    useAutoplay<HTMLDivElement>();
  const elapsed = useRef(0);

  // A new quote starts with a full 5 seconds.
  useEffect(() => {
    elapsed.current = 0;
  }, [active]);

  // After a pause, the timer continues with the time that was left.
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const timer = setTimeout(
      () => setActive((current) => (current + 1) % quotes.length),
      Math.max(QUOTE_MS - elapsed.current, 0),
    );
    return () => {
      clearTimeout(timer);
      elapsed.current += performance.now() - start;
    };
  }, [running, active]);

  return (
    <LazyMotion features={domAnimation} strict>
      <div
        {...rootProps}
        className="oil-quotes"
        role="region"
        aria-roledescription={t("carrossel", "carousel")}
        aria-label={t("Vozes de quem nos escolhe", "Customer voices")}
      >
        <Quote size={34} strokeWidth={1} aria-hidden="true" />
        <div
          className="oil-quote-content"
          // Screen readers announce quote changes only when the visitor makes them.
          aria-live={autoplay ? "off" : "polite"}
          aria-atomic="true"
        >
          <m.div
            key={active}
            initial={{ opacity: reduceMotion ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
          >
            <blockquote className="oil-quote-theme">
              {t(quotes[active].pt, quotes[active].en)}
            </blockquote>
            <p className="oil-quote-name">{quotes[active].name}</p>
          </m.div>
        </div>
        <CarouselDots
          count={quotes.length}
          active={active}
          rowProps={pauseOnHover}
          onSelect={(index) =>
            setActive(Math.min(Math.max(index, 0), quotes.length - 1))
          }
          labels={{
            previous: t("Testemunho anterior", "Previous quote"),
            next: t("Testemunho seguinte", "Next quote"),
            item: (index) =>
              t(`Ir para o testemunho ${index + 1}`, `Go to quote ${index + 1}`),
          }}
        />
      </div>
    </LazyMotion>
  );
}
