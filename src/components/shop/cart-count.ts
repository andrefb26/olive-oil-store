"use client";

import { useEffect, useState } from "react";
import { CART_COUNT_COOKIE } from "@/lib/shop/labels";

const EVENT = "cart:changed";

function readCount(): number {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CART_COUNT_COOKIE}=(\\d+)`));
  return match ? Number(match[1]) : 0;
}

/** Call after a server action changed the cart, so every badge re-reads the cookie. */
export function announceCartChange() {
  window.dispatchEvent(new Event(EVENT));
}

export function useCartCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const update = () => setCount(readCount());
    update();
    window.addEventListener(EVENT, update);
    window.addEventListener("focus", update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener("focus", update);
    };
  }, []);
  return count;
}
