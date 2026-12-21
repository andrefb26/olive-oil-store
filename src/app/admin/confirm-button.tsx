"use client";

import { T } from "@/components/lang-provider";
import { useRef, type ReactNode } from "react";

/**
 * Submit button that asks first. The native <dialog> gives the inert background,
 * Escape to cancel and focus return without extra code. The form's own checks
 * (required fields) run before the question, so it is never asked in vain.
 */
export function ConfirmButton({
  children,
  message,
  confirmLabel = <T pt="Confirmar" en="Confirm" />,
  className = "shop-button",
}: {
  children: ReactNode;
  message: ReactNode;
  confirmLabel?: ReactNode;
  className?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        onClick={() => {
          if (button.current?.form?.reportValidity()) dialog.current?.showModal();
        }}
      >
        {children}
      </button>
      <dialog ref={dialog} className="admin-confirm">
        <p>{message}</p>
        <div className="admin-confirm-actions">
          <button type="button" className="shop-button is-outline" onClick={() => dialog.current?.close()}>
            <T pt="Cancelar" en="Cancel" />
          </button>
          <button
            type="button"
            className="shop-button"
            autoFocus
            onClick={() => {
              dialog.current?.close();
              button.current?.form?.requestSubmit();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
