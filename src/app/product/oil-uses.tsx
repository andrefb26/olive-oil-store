"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { T, useLang } from "@/components/lang-provider";
import { useAutoplay } from "./use-autoplay";

// Time each block stays on screen before the next one shows.
const STEP_MS = 12000;

const uses = [
  {
    label: ["Em cru", "Fresh"],
    title: ["O sabor começa num fio de azeite.", "Flavour begins with a drizzle of olive oil."],
    text: [
      "Cru, o azeite mantém tudo o que a azeitona tem de bom. Faz parte da dieta mediterrânica, e a investigação coloca-o entre as gorduras mais saudáveis para o dia a dia.\n\nHá formas simples de apreciar um bom azeite. Num prato com pão para molhar, o seu sabor ganha destaque, sozinho ou com umas gotas de vinagre balsâmico.\n\nNas saladas, o azeite envolve os ingredientes e liga os sabores. Com salsa, cebola e pimento picados, torna-se um molho verde para acompanhar peixe, carne ou legumes. É também uma forma de conhecer o azeite: sentir o aroma, descobrir o sabor e escolher as combinações de que mais gosta.",
      "Raw, olive oil keeps all the goodness of the olive. It is part of the Mediterranean diet, and research places it among the healthiest fats for everyday use.\n\nThere are simple ways to enjoy good olive oil. In a shallow dish with bread for dipping, its flavour takes centre stage, on its own or with a few drops of balsamic vinegar.\n\nIn salads, olive oil coats the ingredients and brings their flavours together. With chopped parsley, onion and pepper, it becomes a green sauce for fish, meat or vegetables. It is also a way to get to know the oil: enjoy its aroma, explore its flavour and discover your favourite combinations.",
    ],
    images: [
      {
        src: "/images/uses/salad.jpg",
        alt: [
          "Azeite a ser vertido sobre uma salada numa mesa de madeira",
          "Olive oil drizzled over a salad on a wooden table",
        ],
      },
      {
        src: "/images/uses/table.jpg",
        alt: [
          "Pão a ser molhado numa taça de azeite com vinagre balsâmico",
          "Bread dipped into a bowl of olive oil with balsamic vinegar",
        ],
      },
      {
        src: "/images/uses/herb-sauce.jpg",
        alt: [
          "Molho de salsa, pimento e azeite numa taça branca",
          "Parsley, pepper and olive oil sauce in a white bowl",
        ],
      },
    ],
  },
  {
    label: ["Ao lume", "In the kitchen"],
    title: ["A base de tantas receitas.", "The foundation of so many recipes."],
    text: [
      "Muitas receitas começam da mesma forma: um fio de azeite na frigideira e tempo para aquecer. É o primeiro gesto de um refogado e a base de pratos que fazem parte da nossa cozinha.\n\nNa frigideira, acompanha uns camarões salteados com alho. No forno, envolve os legumes do tabuleiro, da couve-flor ao pimento e aos brócolos, enquanto assam. Ao longo da preparação, o azeite recebe os aromas dos restantes ingredientes e ajuda a distribuí-los pelo prato. Está presente tanto na refeição rápida de todos os dias como nas receitas a que dedicamos uma tarde.",
      "Many recipes begin the same way: a drizzle of olive oil in the pan and time for it to warm. This is the start of a refogado, the aromatic base of many Portuguese dishes.\n\nIn the frying pan, olive oil accompanies prawns sautéed with garlic. In the oven, it coats a tray of vegetables, from cauliflower to peppers and broccoli, as they roast. As the food cooks, the oil takes on the aromas of the other ingredients and helps carry them through the dish. It belongs as much in a quick everyday meal as in a recipe we spend an afternoon preparing.",
    ],
    images: [
      {
        src: "/images/uses/cooking.jpg",
        alt: [
          "Azeite a ser vertido de uma colher para uma frigideira",
          "Olive oil poured from a spoon into a frying pan",
        ],
      },
      {
        src: "/images/uses/prawns.jpg",
        alt: [
          "Fio de azeite sobre camarões a saltear numa frigideira ao lume",
          "A drizzle of olive oil over prawns sautéing in a pan on the stove",
        ],
      },
      {
        src: "/images/uses/roast-tray.jpg",
        alt: [
          "Azeite vertido sobre legumes cortados num tabuleiro, prontos para o forno",
          "Olive oil poured over chopped vegetables on a tray, ready for the oven",
        ],
        // Portrait photo: keep the pour near the top in view.
        position: "50% 30%",
      },
    ],
  },
  {
    label: ["À mesa", "At the table"],
    title: ["O azeite na cozinha portuguesa.", "Olive oil in Portuguese cooking."],
    text: [
      "O azeite assume-se como um pilar da cozinha portuguesa.\n\nNo polvo à lagareiro, o azeite envolve os tentáculos e as batatas a murro, levando consigo o sabor do alho. No bacalhau com batatas, junta-se ao alho dourado num molho que convida a aproveitar até ao último pedaço de pão. São pratos em que o azeite ocupa um lugar central, tanto na preparação como no momento de servir.\n\nNa açorda alentejana, é o azeite que liga o pão, os coentros e o alho, com um ovo escalfado por cima. Levado à mesa, permite ainda que cada pessoa dê o seu toque final à refeição. Um gesto familiar, repetido em tantas casas portuguesas.",
      "Olive oil is a cornerstone of Portuguese cooking.\n\nIn polvo à lagareiro, olive oil coats the octopus and crushed roast potatoes, carrying the flavour of garlic throughout. With salt cod and potatoes, it joins golden garlic in a sauce worth savouring with every last piece of bread. These are dishes in which olive oil plays a central role, both in the cooking and at the table.\n\nIn açorda alentejana, olive oil brings together the bread, coriander and garlic, with a poached egg on top. Served at the table, it also lets everyone add their own finishing touch to the meal. A familiar gesture, repeated in homes across Portugal.",
    ],
    images: [
      {
        src: "/images/uses/polvo.jpg",
        alt: [
          "Polvo à lagareiro com batatas a murro num prato de barro",
          "Polvo à lagareiro with crushed roast potatoes in a clay dish",
        ],
      },
      {
        src: "/images/uses/bacalhau.jpg",
        alt: [
          "Bacalhau com batatas, alho e azeite num prato de barro",
          "Salt cod with potatoes, garlic and olive oil in a clay dish",
        ],
      },
      {
        src: "/images/uses/acorda.jpg",
        alt: [
          "Açorda alentejana com ovo escalfado e coentros num prato de barro",
          "Açorda alentejana with a poached egg and coriander in a clay dish",
        ],
      },
    ],
  },
] as const;

// Text on the left, photo on the right. A progress bar under the text moves
// to the next block when it fills. A block with more than one photo splits
// its time equally between them. It follows the same pause rules as the
// production process (see use-autoplay.ts).
export function OilUses() {
  const { t } = useLang();
  const [active, setActive] = useState(0);
  const [frame, setFrame] = useState(0);
  const { autoplay, running, rootProps, pauseOnHover } =
    useAutoplay<HTMLDivElement>();
  const show = (index: number) => {
    setActive(index);
    setFrame(0);
  };
  const next = () => show((active + 1) % uses.length);
  const frames = uses[active].images.length;

  return (
    <div
      {...rootProps}
      className="oil-uses"
      style={
        {
          "--oil-uses-step": `${STEP_MS}ms`,
          "--oil-uses-frame": `${STEP_MS / frames}ms`,
        } as CSSProperties
      }
      data-paused={!running || undefined}
    >
      <div className="oil-uses-copy">
        <div className="oil-uses-texts">
          {uses.map((use, index) => (
            <article
              key={use.label[1]}
              className="oil-uses-text"
              data-active={index === active || undefined}
              aria-hidden={index !== active}
            >
              <h3>
                <T pt={use.title[0]} en={use.title[1]} />
              </h3>
              {t(use.text[0], use.text[1]).split("\n\n").map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </article>
          ))}
        </div>

        <div className="oil-uses-tabs" {...pauseOnHover}>
          {uses.map((use, index) => (
            <button
              key={use.label[1]}
              type="button"
              className="oil-uses-tab"
              onClick={() => show(index)}
              aria-current={index === active ? "true" : undefined}
            >
              <span className="oil-uses-bar">
                {autoplay && index === active && (
                  <span
                    key={active}
                    className="oil-uses-fill is-running"
                    onAnimationEnd={(event) => {
                      if (event.target === event.currentTarget) next();
                    }}
                  >
                    {/* Invisible timer for the photos inside the block. It
                        shares the bar's pause state, so both stay in step. */}
                    {frames > 1 && (
                      <span
                        className="oil-uses-tick"
                        style={{ animationIterationCount: frames }}
                        onAnimationIteration={(event) => {
                          event.stopPropagation();
                          setFrame((f) => Math.min(f + 1, frames - 1));
                        }}
                        onAnimationEnd={(event) => event.stopPropagation()}
                      />
                    )}
                  </span>
                )}
                {(index < active || (!autoplay && index === active)) && (
                  <span className="oil-uses-fill" />
                )}
              </span>
              <span className="oil-uses-tab-label">
                <T pt={use.label[0]} en={use.label[1]} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="oil-uses-media">
        {uses.flatMap((use, index) =>
          use.images.map((image, imageIndex) => {
            const shown = index === active && imageIndex === frame;
            return (
              <Image
                key={`${index}-${image.src}`}
                src={image.src}
                alt={shown ? t(image.alt[0], image.alt[1]) : ""}
                aria-hidden={!shown}
                fill
                // object-fit: cover draws the photos wider than their box.
                // This keeps the base widths up to 1880px; wider, the drawn
                // width stays near 940px. Check: bun run check:images
                sizes="(max-width: 770px) 100vw, (max-width: 1880px) 50vw, 940px"
                className="oil-uses-image"
                style={
                  "position" in image
                    ? { objectPosition: image.position }
                    : undefined
                }
                data-active={shown || undefined}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}
