"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useModal } from "@/hooks/use-modal";

/**
 * State and behaviour of the mobile menu: open and close, close on route
 * change, page lock while open, and modal focus handling.
 */
export function useMobileMenu(pathname: string) {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);

  // Close the menu when the route changes.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  // Lock the page while the menu is open. The "menu-open" class also hides the
  // page under the menu, because iOS Safari shows the page below its toolbar.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("menu-open", open);
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      root.classList.remove("menu-open");
      document.body.style.overflow = "";
    };
  }, [open]);

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  // The nav stays usable, so the burger button can close the menu.
  useModal({
    open,
    onClose: close,
    keep: [navRef, menuRef],
    returnFocus: burgerRef,
  });

  // The closed menu sits over the page with visibility: hidden, so the
  // browser loads its branch image at once, before the page's own images.
  // Add the branch only after the page load event, or when the menu opens.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const ready = () => setLoaded(true);
    if (document.readyState === "complete") {
      const id = window.setTimeout(ready, 0);
      return () => window.clearTimeout(id);
    }
    window.addEventListener("load", ready, { once: true });
    return () => window.removeEventListener("load", ready);
  }, []);

  return {
    open,
    toggle,
    close,
    showBranch: loaded || open,
    navRef,
    menuRef,
    burgerRef,
  };
}
