"use client";

import { useCallback, useState } from "react";
import { LazyMotion, domMax, m } from "motion/react";
import { useLang } from "@/components/lang-provider";
import { processSteps, StepCopy } from "./_process";
import { StepTimer } from "./_process/step-timer";
import { useAutoplay } from "./use-autoplay";

/** Time on each step before the process moves on by itself. */
const STEP_DURATION = 20_000;

// The section and text area have fixed sizes, so switching steps never moves
// the layout. Each step's text and artwork live in ./_process.
export function ProductProcess() {
  const [active, setActive] = useState(0);
  const { lang, t } = useLang();
  // The process lays out its children absolutely and has no height of its
  // own, so watch the section around it.
  const { autoplay, running, rootProps, pauseOnHover, reduceMotion } =
    useAutoplay<HTMLDivElement>((root) => root.closest("section") ?? root);
  const Art = processSteps[active].Art;
  const next = useCallback(
    () => setActive((current) => (current + 1) % processSteps.length),
    [],
  );

  return (
    // domMax, not domAnimation: the step buttons use layout animation.
    <LazyMotion features={domMax} strict>
      <div
        {...rootProps}
        className="oil-process"
      >
        <div aria-hidden="true">
          <m.div
            key={active}
            className="oil-process-content oil-process-art-left"
            initial={{ opacity: reduceMotion ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.4 }}
          >
            <div className="oil-process-scene">
              <Art />
            </div>
          </m.div>
        </div>
        {/* Every step's text shares one grid cell. The area keeps the size of the
            longest step, so switching steps never moves the layout. */}
        <div
          id="oil-process-panel"
          className="oil-process-copy-area"
          // Screen readers announce step changes only when the visitor makes them.
          aria-live={autoplay ? "off" : "polite"}
        >
          {processSteps.map((step, index) => (
            <StepCopy
              key={step.title.en}
              step={step}
              index={index}
              active={active === index}
            />
          ))}
        </div>
        <div className="oil-process-controls">
          <div
            className="oil-step-list"
            {...pauseOnHover}
            role="group"
            aria-label={t("Etapas de produção", "Production steps")}
          >
            {processSteps.map((item, index) => (
              <m.button
                layout
                transition={{ duration: reduceMotion ? 0 : 0.35 }}
                key={item.title.en}
                type="button"
                className={`oil-step ${active === index ? "is-active" : ""}`}
                aria-pressed={active === index}
                aria-controls="oil-process-panel"
                onClick={() => setActive(index)}
              >
                {/* The name is the visible number plus the step title, so speech
                    input users can say what they see (WCAG 2.5.3). */}
                <span>0{index + 1}</span>{" "}
                {active === index ? (
                  <m.span
                    initial={{ opacity: reduceMotion ? 1 : 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: reduceMotion ? 0 : 0.25 }}
                    className="oil-step-label"
                  >
                    {item.title[lang]}
                  </m.span>
                ) : (
                  <span className="sr-only">{item.title[lang]}</span>
                )}
                {autoplay && active === index && (
                  <StepTimer
                    key={active}
                    duration={STEP_DURATION}
                    running={running}
                    onDone={next}
                  />
                )}
              </m.button>
            ))}
          </div>
        </div>
      </div>
    </LazyMotion>
  );
}
