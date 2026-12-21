import type { CSSProperties, ReactNode } from "react";

export type WcEllipse = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  fill: string;
  opacity: number;
};

type WcSplashProps = {
  id: string;
  viewBox: string;
  ellipses: WcEllipse[];
  baseFrequency?: string;
  numOctaves?: number;
  seed?: number;
  scale?: number;
  className?: string;
  style?: CSSProperties;
};

export function WcSplash({
  id,
  viewBox,
  ellipses,
  baseFrequency = "0.025 0.04",
  numOctaves = 5,
  seed = 1,
  scale = 22,
  className,
  style,
}: WcSplashProps) {
  return (
    <svg
      className={`wc-splash${className ? ` ${className}` : ""}`}
      style={style}
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
    >
      <filter id={id}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency={baseFrequency}
          numOctaves={numOctaves}
          seed={seed}
          result="n"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="n"
          scale={scale}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
      {ellipses.map((e, i) => (
        <ellipse
          key={i}
          cx={e.cx}
          cy={e.cy}
          rx={e.rx}
          ry={e.ry}
          fill={e.fill}
          filter={`url(#${id})`}
          opacity={e.opacity}
        />
      ))}
    </svg>
  );
}

type WcSketchFrameProps = {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  label?: ReactNode;
  icon?: ReactNode;
  labelStyle?: CSSProperties;
};

export function WcSketchFrame({
  className,
  style,
  children,
  label,
  icon,
  labelStyle,
}: WcSketchFrameProps) {
  return (
    <div className={`wc-sketch${className ? ` ${className}` : ""}`} style={style}>
      {children}
      {(icon || label) && (
        <div className="wc-sketch-inner" style={{ gap: "0.75rem" }}>
          {icon}
          {label && (
            <p
              className="img-placeholder-text"
              style={{
                position: "relative",
                zIndex: 2,
                background:
                  "color-mix(in srgb, var(--white) 80%, transparent)",
                padding: "0.3rem 0.9rem",
                ...labelStyle,
              }}
            >
              {label}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
