"use client";

import { useState, useCallback, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { T, useLang } from "@/components/lang-provider";
import { useModal } from "@/hooks/use-modal";
import { MAP_LINKS } from "@/lib/business";

const LINKS = [
  { name: "Google Maps", href: MAP_LINKS.google },
  { name: "Apple Maps", href: MAP_LINKS.apple },
  { name: "Waze", href: MAP_LINKS.waze },
];

export function DirectionsTrigger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const close = useCallback(() => setOpen(false), []);

  // The rest of the page is inert while the sheet is open, so Tab stays in it.
  // Focus goes back to the address button, so keyboard and screen reader
  // users continue where they were.
  useModal({
    open,
    onClose: close,
    keep: [overlayRef],
    returnFocus: triggerRef,
    initialFocus: sheetRef,
  });

  const handleClick = useCallback(() => {
    const isMobile = window.matchMedia("(max-width: 990px)").matches;
    if (isMobile) {
      setOpen(true);
    } else {
      window.open(MAP_LINKS.google, "_blank", "noopener,noreferrer");
    }
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        onClick={handleClick}
      >
        {children}
      </button>

      {/* The sheet goes on the body, so a parent stacking context (for example
          a section with isolation: isolate) cannot paint over it. */}
      {open &&
        createPortal(
          <div ref={overlayRef} className="directions-overlay" onClick={close}>
            <div
              ref={sheetRef}
              className="directions-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="directions-sheet-header">
                <p className="directions-sheet-title" id={titleId}>
                  <T pt="Abrir com" en="Open with" />
                </p>
                <button
                  type="button"
                  className="directions-sheet-close"
                  onClick={close}
                  aria-label={t("Fechar", "Close")}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 5l10 10M15 5 5 15"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
              <div className="directions-sheet-options">
                {LINKS.map((link) => (
                  <a
                    key={link.name}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="directions-option"
                    onClick={close}
                  >
                    {link.name}
                  </a>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
