"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/lang-provider";

type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Cloudflare's "are you human?" check. It adds the cf-turnstile-response field
 * to the form it sits in. A token works once, so the widget resets whenever
 * resetKey changes (pass the form's result). Renders nothing without a site key.
 */
export function Turnstile({ action, resetKey }: { action: string; resetKey?: unknown }) {
  const { lang } = useLang();
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [ready, setReady] = useState(false);

  // Draws the widget on every mount and removes it on unmount, so it survives
  // React's double mount in development and client-side navigation.
  useEffect(() => {
    if (!ready || !SITE_KEY || !container.current || !window.turnstile) return;
    const id = window.turnstile.render(container.current, { sitekey: SITE_KEY, action, language: lang, size: "flexible" });
    widgetId.current = id;
    return () => {
      window.turnstile?.remove(id);
      widgetId.current = null;
    };
  }, [ready, action, lang]);

  useEffect(() => {
    if (widgetId.current !== null) window.turnstile?.reset(widgetId.current);
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return (
    <>
      {/* onReady also fires when the script was already loaded by another page. */}
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={container} className="turnstile" />
    </>
  );
}
