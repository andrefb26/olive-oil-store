"use client";

import Image from "next/image";
import type React from "react";
import { useLang } from "@/components/lang-provider";
import { ImagePlaceholder } from "../image-placeholder";

export type Bilingual = { pt: string; en: string };

/**
 * One production step. Every step uses the same shell, so the text follows one
 * standard: a kicker ("Etapa 0N · Título"), one heading and short paragraphs.
 */
export type ProcessStep = {
  title: Bilingual;
  heading: Bilingual;
  /** One string per paragraph. Keep each paragraph to 2–4 short sentences. */
  body: { pt: string[]; en: string[] };
  /** The step's artwork. Build it with <StepArt>. */
  Art: () => React.ReactNode;
};

type StepArtProps = {
  /** Path in /public. Leave empty to show the art brief placeholder. */
  src?: string;
  /** Art brief shown until the illustration exists. */
  brief: Bilingual;
  /**
   * Percent of the art width to shift the image left on desktop. Use it when
   * the subject sits too close to the fade on the right.
   */
  pull?: number;
};

/** Artwork for one step. The fade on the right comes from .oil-process-art. */
export function StepArt({ src, brief, pull = 0 }: StepArtProps) {
  const { t } = useLang();
  return (
    <>
      <div
        className={`oil-process-art${pull ? " oil-process-art-pulled" : ""}`}
        style={
          pull
            ? ({ "--oil-art-pull": `${pull}%` } as React.CSSProperties)
            : undefined
        }
      >
        <Image
          src={src ?? "/images/process/placeholder.svg"}
          alt=""
          fill
          sizes="(max-width: 770px) 100vw, 66vw"
        />
      </div>
      {!src && (
        <div className="oil-process-art-note">
          <ImagePlaceholder illustration pt={brief.pt} en={brief.en} />
          <p className="oil-art-size">1600 × 2000 px · 4:5</p>
          <p className="oil-art-direction">
            {t(
              "Sujeito à esquerda. Esbater para a direita.",
              "Subject on the left. Fade toward the right.",
            )}
          </p>
        </div>
      )}
    </>
  );
}

type StepCopyProps = {
  step: ProcessStep;
  index: number;
  active: boolean;
};

/** Text for one step. All steps share one grid cell in .oil-process-copy-area. */
export function StepCopy({ step, index, active }: StepCopyProps) {
  const { lang, t } = useLang();
  return (
    <div
      className={`oil-process-copy ${active ? "is-active" : ""}`}
      aria-hidden={!active}
      inert={!active}
    >
      <span className="oil-kicker">
        {t("Etapa", "Step")} {String(index + 1).padStart(2, "0")} ·{" "}
        {step.title[lang]}
      </span>
      <h3>{step.heading[lang]}</h3>
      {step.body[lang].map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  );
}
