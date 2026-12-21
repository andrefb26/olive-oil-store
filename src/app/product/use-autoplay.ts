"use client";

import { useEffect, useRef, useState } from "react";
import type React from "react";
import { useReducedMotion } from "motion/react";

/**
 * Shared pause rules for the product page carousels that move on by themselves.
 *
 * The timer runs only while the visitor can see the section and is not reading
 * or using it. It pauses when:
 * - the section is off screen or the browser tab is hidden,
 * - the mouse is over an element that spreads `pauseOnHover`,
 * - a keyboard user focuses a control inside the root.
 * Autoplay is off when the visitor asks for reduced motion.
 *
 * @param watch Picks the element to watch for visibility. Defaults to the root.
 */
export function useAutoplay<T extends HTMLElement>(
  watch: (root: T) => Element = (root) => root,
) {
  const rootRef = useRef<T>(null);
  const watchRef = useRef(watch);
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.4 },
    );
    observer.observe(watchRef.current(root));
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const autoplay = !reduceMotion;
  const running = autoplay && onScreen && pageVisible && !hovered && !focused;

  /** Spread on the root element. */
  const rootProps = {
    ref: rootRef,
    onFocus: (event: React.FocusEvent) => {
      // Keyboard focus pauses the timer. A mouse click on a control does not.
      if (event.target.matches(":focus-visible")) setFocused(true);
    },
    onBlur: (event: React.FocusEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
    },
  };

  /** Spread on the step buttons or tabs. Hovering the text does not pause. */
  const pauseOnHover = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setHovered(true);
    },
    onPointerLeave: () => setHovered(false),
  };

  return { autoplay, running, rootProps, pauseOnHover, reduceMotion };
}
