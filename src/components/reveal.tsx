"use client";

import {
  createElement,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";

type RevealTag = "div" | "section" | "p" | "h1" | "h2" | "h3" | "span" | "ul";

type RevealProps = {
  as?: RevealTag;
  delay?: 0 | 1 | 2 | 3 | 4;
  variant?: "default" | "paint";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  threshold?: number;
};

export function Reveal({
  as = "div",
  delay = 0,
  variant = "default",
  className,
  style,
  children,
  threshold = 0.15,
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            entry.target
              .querySelectorAll<HTMLElement>(".quality-bar-fill")
              .forEach((bar) => bar.classList.add("animated"));
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold },
    );
    obs.observe(el);

    return () => obs.disconnect();
  }, [threshold]);

  const baseClass = variant === "paint" ? "reveal-paint" : "reveal";
  const classes = [
    baseClass,
    delay > 0 ? `reveal-delay-${delay}` : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return createElement(
    as,
    { ref, className: classes, style },
    children,
  );
}
