"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLang } from "@/components/lang-provider";
import { BUSINESS } from "@/lib/business";
import "./contact-links.css";

const EMAIL = BUSINESS.email;

// A mouse or trackpad, not a touch screen.
const DESKTOP_QUERY = "(hover: hover) and (pointer: fine)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on devices with a mouse. The server and first render assume a phone. */
function useIsDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

type PhoneLinkProps = {
  /** Digits with the country code, for example "+351910000000". */
  number: string;
  children: React.ReactNode;
  className?: string;
};

/** Phones call the number on tap. Desktops show it as plain text. */
export function PhoneLink({ number, children, className }: PhoneLinkProps) {
  const desktop = useIsDesktop();
  if (desktop) {
    return <span className={className ? `${className} phone-text` : "phone-text"}>{children}</span>;
  }
  return (
    <a href={`tel:${number}`} className={className}>
      {children}
    </a>
  );
}

/**
 * Phones open the mail app. Desktops copy the address and show "Copiado",
 * because many people there have no mail app set up. If copying fails, the
 * link opens the mail app as usual.
 */
export function EmailLink({ className }: { className?: string }) {
  const { t } = useLang();
  const desktop = useIsDesktop();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!desktop || !navigator.clipboard) return;
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <span className="email-link">
      <a
        href={`mailto:${EMAIL}`}
        className={className}
        onClick={onClick}
        title={desktop ? t("Clique para copiar", "Click to copy") : undefined}
      >
        {EMAIL}
      </a>
      <span className={`email-copied${copied ? " show" : ""}`} role="status">
        {copied ? t("Copiado", "Copied") : ""}
      </span>
    </span>
  );
}
