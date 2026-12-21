"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useScroll } from "motion/react";
import { TimelineSpine } from "./timeline-spine";

/** Height of the trail's tip, as a share of the screen height from the top. */
const TRAIL_LINE = 0.6;

export function Timeline({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  // The trail's tip follows a fixed line a little below the middle of the
  // screen, so it sits at the same height as the reader scrolls.
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: [`start ${TRAIL_LINE * 100}%`, `end ${TRAIL_LINE * 100}%`],
  });

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const items = Array.from(
      container.querySelectorAll<HTMLElement>(".timeline-item"),
    );
    let activeIdx = -1;
    const bloomTimers = new Map<number, number>();

    function update() {
      // A dot lights up when the trail's tip reaches it.
      const trigger = window.innerHeight * TRAIL_LINE;
      // The year and title ink up from when the dot enters the bottom of the
      // screen until it reaches the trigger line.
      const inkStart = window.innerHeight * 0.95;
      let candidate = -1;
      for (let i = 0; i < items.length; i++) {
        const dot = items[i].querySelector<HTMLElement>(".tl-dot");
        if (!dot) continue;
        const top = dot.getBoundingClientRect().top;
        if (top <= trigger) candidate = i;
        const ink = Math.min(Math.max((inkStart - top) / (inkStart - trigger), 0), 1);
        items[i].style.setProperty("--tl-ink", ink.toFixed(3));
      }
      if (candidate === activeIdx) return;

      items.forEach((el, i) => {
        el.classList.toggle("tl-item-passed", i < candidate);
        el.classList.toggle("tl-item-active", i === candidate);
      });

      if (candidate >= 0 && candidate > activeIdx) {
        const idx = candidate;
        items[idx].classList.add("tl-bloom-once");
        bloomTimers.get(idx) && window.clearTimeout(bloomTimers.get(idx));
        const t = window.setTimeout(() => {
          items[idx]?.classList.remove("tl-bloom-once");
          bloomTimers.delete(idx);
        }, 600);
        bloomTimers.set(idx, t);
      }

      activeIdx = candidate;
    }

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      bloomTimers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div ref={ref} className="timeline">
      <TimelineSpine progress={scrollYProgress} hostRef={ref} />
      {children}
    </div>
  );
}
