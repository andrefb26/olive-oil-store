"use client";

import { useEffect } from "react";
import { useLang } from "@/components/lang-provider";
import type { LocalizedPageMetadata } from "@/lib/page-metadata";

export function LocalizedMetadata({
  metadata,
}: {
  metadata: LocalizedPageMetadata;
}) {
  const { lang } = useLang();

  useEffect(() => {
    const { title, description } = metadata[lang];
    const apply = () => {
      if (document.title !== title) document.title = title;
      const meta = document.querySelector('meta[name="description"]');
      if (meta && meta.getAttribute("content") !== description) {
        meta.setAttribute("content", description);
      }
    };
    apply();
    // Next.js streams the server metadata (in Portuguese) into the head after
    // the page loads, which writes the Portuguese title back. Apply again
    // whenever the head changes.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });
    return () => observer.disconnect();
  }, [lang, metadata]);

  return null;
}
