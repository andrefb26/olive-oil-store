"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type React from "react";
import "./carousel-dots.css";

type CarouselDotsProps = {
  count: number;
  active: number;
  onSelect: (index: number) => void;
  labels: { previous: string; next: string; item: (index: number) => string };
  /** Extra props for the dots row, for example hover handlers that pause autoplay. */
  rowProps?: React.HTMLAttributes<HTMLDivElement>;
};

export function CarouselDots({
  count,
  active,
  onSelect,
  labels,
  rowProps,
}: CarouselDotsProps) {
  return (
    <div className="oil-dots" {...rowProps}>
      <button
        type="button"
        className="oil-dots-arrow"
        onClick={() => onSelect(active - 1)}
        disabled={active === 0}
        aria-label={labels.previous}
      >
        <ChevronLeft size={20} strokeWidth={1.5} />
      </button>
      {Array.from({ length: count }, (_, index) => (
        <button
          key={index}
          type="button"
          className="oil-dot"
          onClick={() => onSelect(index)}
          aria-label={labels.item(index)}
          aria-current={index === active ? "true" : undefined}
        />
      ))}
      <button
        type="button"
        className="oil-dots-arrow"
        onClick={() => onSelect(active + 1)}
        disabled={active === count - 1}
        aria-label={labels.next}
      >
        <ChevronRight size={20} strokeWidth={1.5} />
      </button>
    </div>
  );
}
