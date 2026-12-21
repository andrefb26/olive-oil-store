"use client";

import { useEffect, useRef, type RefObject } from "react";

type Options = {
  open: boolean;
  onClose: () => void;
  /**
   * Elements that stay usable while the modal is open: the modal itself, and
   * for example the button that toggles it. Every other child of <body> becomes
   * inert, so Tab, clicks and screen readers stay in the kept elements.
   */
  keep: RefObject<HTMLElement | null>[];
  /** Gets focus back when the modal closes with focus inside it. */
  returnFocus: RefObject<HTMLElement | null>;
  /** Moves focus to the first control in this element when the modal opens. */
  initialFocus?: RefObject<HTMLElement | null>;
};

const FOCUSABLE = "a[href], button:not([disabled]), input, select, textarea";

/** Shared modal behaviour: inert background, Escape to close, focus return. */
export function useModal({ open, onClose, keep, returnFocus, initialFocus }: Options) {
  // Effects read the latest values without running again on every render.
  const latest = useRef({ onClose, keep, returnFocus, initialFocus });
  useEffect(() => {
    latest.current = { onClose, keep, returnFocus, initialFocus };
  });

  useEffect(() => {
    if (!open) return;
    const { keep, returnFocus, initialFocus } = latest.current;
    const kept = keep.map((ref) => ref.current).filter((el) => el !== null);

    const background = [...document.body.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        !child.inert &&
        !kept.some((el) => child.contains(el)),
    );
    background.forEach((el) => (el.inert = true));

    initialFocus?.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") latest.current.onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      background.forEach((el) => (el.inert = false));
      // Focus goes back when it was in the modal, or when it was lost because
      // the modal left the page or became inert. Otherwise it stays put.
      const active = document.activeElement;
      const lost = !active || active === document.body;
      if (lost || kept.some((el) => el.contains(active))) {
        returnFocus.current?.focus();
      }
    };
  }, [open]);
}
