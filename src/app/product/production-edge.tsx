/**
 * Gold band above the top wave of the production section.
 *
 * The section gets its wave from a CSS mask (section-mask.svg), and the mask
 * clips anything inside the section. So this band sits behind the section in a
 * separate layer. It copies the mask's viewBox, curve and grain, and CSS lifts
 * it by a fixed number of pixels. The section covers everything below its
 * wave, so only a band of that thickness shows above it on every screen size.
 */
export function ProductionEdge() {
  return (
    <svg
      className="oil-production-edge"
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter
          id="oil-production-edge-grain"
          x="-5%"
          y="-5%"
          width="110%"
          height="110%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035 0.08"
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
      <path
        d="M-20 63 C187 13 346 108 585 66 S920 24 1125 61 S1350 92 1460 46 L1460 240 L-20 240Z"
        fill="var(--gold-light)"
        opacity="0.25"
        filter="url(#oil-production-edge-grain)"
      />
    </svg>
  );
}
