type HomeWatercolorDividerProps = {
  id: string;
  flipped?: boolean;
  wash?: boolean;
};

export function HomeWatercolorDivider({
  id,
  flipped = false,
  wash = true,
}: HomeWatercolorDividerProps) {
  return (
    <svg
      className="home-watercolor-divider"
      viewBox="0 0 1440 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={id} x="-5%" y="-40%" width="110%" height="180%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.08"
            numOctaves={3}
            seed={7}
            result="grain"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="grain"
            scale={9}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g transform={flipped ? "translate(1440 0) scale(-1 1)" : undefined}>
        {wash && (
          <path
            d="M-20 42 C190 4 320 79 570 45 S900 7 1120 40 S1340 70 1460 24 L1460 120 L-20 120Z"
            fill="var(--home-edge-wash)"
            opacity="0.25"
            filter={`url(#${id})`}
          />
        )}
        <path
          d="M-20 55 C190 15 340 93 585 57 S920 22 1125 53 S1350 80 1460 40 L1460 120 L-20 120Z"
          fill="var(--home-section-color)"
          filter={`url(#${id})`}
        />
        <path
          d="M-20 88 Q360 98 720 88 T1460 88 V120 H-20Z"
          fill="var(--home-section-color)"
        />
      </g>
    </svg>
  );
}
