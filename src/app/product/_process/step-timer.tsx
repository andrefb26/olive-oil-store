"use client";

import { useEffect, useRef } from "react";

type StepTimerProps = {
  /** Time on one step, in milliseconds. */
  duration: number;
  /** When false, the timer holds its place and the dot stops. */
  running: boolean;
  /** Called once when the dot completes the full loop. */
  onDone: () => void;
};

/**
 * A gold trail and a small dot that travel once around the active step button.
 * Place it inside the button. Give it a new key on every step change to restart.
 */
export function StepTimer({ duration, running, onDone }: StepTimerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const elapsed = useRef(0);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    let size = "";

    const draw = (now: number) => {
      elapsed.current = Math.min(elapsed.current + now - last, duration);
      last = now;
      const svg = svgRef.current;
      const trail = trailRef.current;
      const dot = dotRef.current;
      if (svg && trail && dot) {
        // The button grows when it opens, so read the SVG size on every frame.
        // The viewBox must equal that size, or the browser scales the path off
        // the border. Use the computed size: it keeps fractions (offsetWidth
        // rounds them), and it ignores the transform Motion animates the
        // growth with (getBoundingClientRect would include it).
        const style = getComputedStyle(svg);
        const width = parseFloat(style.width);
        const height = parseFloat(style.height);
        const nextSize = `${width}x${height}`;
        if (nextSize !== size) {
          size = nextSize;
          svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
          trail.setAttribute("d", stadium(width, height));
        }
        const length = trail.getTotalLength();
        const progress = elapsed.current / duration;
        const point = trail.getPointAtLength(progress * length);
        trail.style.strokeDasharray = `${progress * length} ${length}`;
        dot.setAttribute("cx", String(point.x));
        dot.setAttribute("cy", String(point.y));
        // Hidden until it has a position, so it never flashes at the top left.
        dot.style.opacity = "1";
      }
      if (elapsed.current >= duration) {
        done.current();
        return;
      }
      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [running, duration]);

  return (
    <svg ref={svgRef} className="oil-step-timer" aria-hidden="true">
      <path ref={trailRef} className="oil-step-timer-trail" />
      <circle ref={dotRef} className="oil-step-timer-dot" r="3" />
    </svg>
  );
}

/** Pill outline that starts at the top centre and runs clockwise. */
function stadium(width: number, height: number) {
  const inset = 1;
  const r = Math.max(height / 2 - inset, 0);
  const left = inset + r;
  const right = Math.max(width - inset - r, left);
  const top = inset;
  const bottom = height - inset;
  const middle = width / 2;
  return [
    `M ${middle} ${top}`,
    `H ${right}`,
    `A ${r} ${r} 0 0 1 ${right} ${bottom}`,
    `H ${left}`,
    `A ${r} ${r} 0 0 1 ${left} ${top}`,
    "Z",
  ].join(" ");
}
