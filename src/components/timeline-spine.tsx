"use client";

import { useEffect, useRef, useState } from "react";
import {
  LazyMotion,
  domAnimation,
  m,
  useTransform,
  type MotionValue,
} from "motion/react";

type Props = {
  progress: MotionValue<number>;
  hostRef: React.RefObject<HTMLDivElement | null>;
};

export function TimelineSpine({ progress, hostRef }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [h, setH] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ro = new ResizeObserver(([entry]) => {
      setH(Math.round(entry.contentRect.height));
    });
    ro.observe(host);
    return () => ro.disconnect();
  }, [hostRef]);

  // The drawn trail is clipped to a rectangle that grows with the scroll.
  // The viewBox height equals the timeline height in px, so the clip edge
  // sits exactly where the scroll progress says. A stroke dash with
  // pathLength does not work here: non-scaling-stroke measures the dash in
  // screen pixels, so the visible trail stopped short of its position.
  const clipHeight = useTransform(progress, [0, 1], [0, h]);

  // Sinuous path: subtle ±4px wander around the centre line (x=30 in our 60-wide strip).
  const d =
    h > 0
      ? `M30 0 C 34 ${h * 0.28}, 26 ${h * 0.55}, 30 ${h * 0.78} S 31 ${h * 0.94}, 30 ${h}`
      : "M30 0 L 30 1";

  return (
    <LazyMotion features={domAnimation} strict>
      <svg
        ref={ref}
        className="tl-spine"
        viewBox={`0 0 60 ${h || 1}`}
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <filter
            id="tl-oil-bleed"
            x="-30%"
            y="-1%"
            width="160%"
            height="102%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9 0.05"
              numOctaves={2}
              seed={3}
              result="n"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale={2}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <clipPath id="tl-oil-progress" clipPathUnits="userSpaceOnUse">
            <m.rect x="-30" y="0" width="120" style={{ height: clipHeight }} />
          </clipPath>
          <linearGradient id="tl-oil-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--olive)" stopOpacity="0.55" />
            <stop offset="55%" stopColor="var(--olive)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="1" />
          </linearGradient>
        </defs>

        <path
          d={d}
          stroke="var(--olive-pale)"
          strokeWidth="1.4"
          fill="none"
          filter="url(#tl-oil-bleed)"
          opacity="0.6"
          vectorEffect="non-scaling-stroke"
        />
        <g clipPath="url(#tl-oil-progress)">
          <path
            d={d}
            stroke="url(#tl-oil-gradient)"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            filter="url(#tl-oil-bleed)"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
    </LazyMotion>
  );
}
