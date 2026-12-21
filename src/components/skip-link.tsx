"use client";

import type { MouseEvent } from "react";
import { T } from "@/components/lang-provider";

const TARGET_ID = "main-content";

/**
 * "Skip to content" link for keyboard users. It is hidden until it gets focus.
 *
 * A plain #main-content link adds a history entry that the Next.js router does
 * not know, so the Back button then changes the URL but not the page. This link
 * moves focus in place instead. The href is the fallback before hydration.
 */
export function SkipLink() {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = document.getElementById(TARGET_ID);
    if (!main) return;
    event.preventDefault();
    // main is focusable only while it has focus, so a mouse click on page
    // text never moves focus to it.
    main.setAttribute("tabindex", "-1");
    main.addEventListener("blur", () => main.removeAttribute("tabindex"), {
      once: true,
    });
    main.focus();
  };

  return (
    <a className="skip-link" href={`#${TARGET_ID}`} onClick={skip}>
      <T pt="Saltar para o conteúdo" en="Skip to content" />
    </a>
  );
}
