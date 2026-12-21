"use client";

import { useRef } from "react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { useGesture } from "@use-gesture/react";

const SPRING = { type: "spring" as const, stiffness: 400, damping: 30 };
const FLY_OUT = { duration: 0.22, ease: [0.4, 0, 1, 1] as const };
/** A release further than this flings the card. */
const FLING_PX = 70;
/** A release faster than this (px/ms) flings the card, even when short. */
const FLING_SPEED = 0.5;
/** Mouse drag tilts the card by this many degrees per pixel. */
const DRAG_TILT = 0.04;

/**
 * Drag and pinch for a postcard. A mouse or pen drags the card. Two fingers
 * move, scale and rotate it; one finger keeps scrolling the page. On release
 * the card springs back to its anchor.
 *
 * With `onFling`, a long or fast release and a tap fly the card out, then
 * call `onFling` so a stack can send the card to the back.
 */
export function usePostcardGesture({
  onFling,
  enabled = true,
}: {
  onFling?: () => void;
  enabled?: boolean;
} = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const scale = useMotionValue(1);
  const reduceMotion = useReducedMotion();
  // No new gesture starts while the card flies out.
  const flying = useRef(false);
  // A pinch ends with a finger lift, which must not count as a tap.
  const pinched = useRef(false);

  const reset = () => {
    for (const [value, rest] of [
      [x, 0],
      [y, 0],
      [rotate, 0],
      [scale, 1],
    ] as const) {
      if (reduceMotion) value.jump(rest);
      else animate(value, rest, SPRING);
    }
  };

  const fling = (dirX: number, dirY: number) => {
    if (!onFling) return reset();
    flying.current = true;
    const done = () => {
      onFling();
      x.jump(0);
      y.jump(0);
      rotate.jump(0);
      scale.jump(1);
      flying.current = false;
    };
    if (reduceMotion) return done();
    animate(x, dirX * 350, FLY_OUT);
    animate(y, dirY * 350, FLY_OUT);
    animate(rotate, dirX * 25, FLY_OUT);
    animate(scale, 0.8, FLY_OUT).then(done);
  };

  const release = (speed = 0) => {
    const dx = x.get();
    const dy = y.get();
    const d = Math.hypot(dx, dy);
    if (onFling && d > 0 && (d > FLING_PX || speed > FLING_SPEED)) {
      fling(dx / d, dy / d);
    } else {
      reset();
    }
  };

  useGesture(
    {
      onDrag: ({
        event,
        last,
        tap,
        movement: [mx, my],
        velocity,
        cancel,
      }) => {
        if (!enabled || flying.current) return cancel();
        const touch = "pointerType" in event && event.pointerType === "touch";
        if (tap) {
          if (!pinched.current) fling(0.7, -0.7);
          pinched.current = false;
          return;
        }
        // The finger lift that ends a pinch also ends this drag.
        if (last) pinched.current = false;
        // One finger scrolls the page; two fingers belong to the pinch.
        if (touch) return;
        x.set(mx);
        y.set(my);
        rotate.set(mx * DRAG_TILT);
        if (last) release(Math.hypot(velocity[0], velocity[1]));
      },
      onPinch: ({ event, first, last, origin: [ox, oy], da: [d, a], memo }) => {
        if (!enabled || flying.current) return memo;
        event.preventDefault();
        const start = first || !memo ? { ox, oy, d, a } : memo;
        // Mark the pinch only while it runs. Its last event can come after the
        // drag has already cleared the flag.
        if (!last) pinched.current = true;
        x.set(ox - start.ox);
        y.set(oy - start.oy);
        scale.set(d / start.d);
        rotate.set(a - start.a);
        if (last) release();
        return start;
      },
    },
    {
      target: ref,
      eventOptions: { passive: false },
      drag: { filterTaps: true, pointer: { keys: false } },
      pinch: { pointer: { touch: true } },
    },
  );

  return { ref, style: { x, y, rotate, scale } };
}
