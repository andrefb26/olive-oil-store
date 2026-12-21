"use client";

import { useEffect } from "react";
import { announceCartChange } from "./cart-count";

/** Refreshes the nav badge after a form action re-rendered the page with a new cart. */
export function CartSync({ count }: { count: number }) {
  useEffect(() => {
    announceCartChange();
  }, [count]);
  return null;
}
