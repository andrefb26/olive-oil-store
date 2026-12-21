"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLang } from "@/components/lang-provider";
import type { Bilingual } from "@/lib/shop/labels";

type FieldProps = {
  name: string;
  label: ReactNode;
  error?: Bilingual;
  hint?: ReactNode;
  type?: string;
  defaultValue?: string;
  autoComplete?: string;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
  inputMode?: "text" | "email" | "tel" | "numeric";
  onChange?: (value: string) => void;
  multiline?: boolean;
};

/** Labelled input with its server-side error. Server validation is the one that counts. */
export function Field({ name, label, error, hint, multiline, onChange, ...input }: FieldProps) {
  const { t } = useLang();
  const [shown, setShown] = useState(false);
  const id = `field-${name}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const common = {
    id,
    name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    onChange: onChange ? (e: { currentTarget: { value: string } }) => onChange(e.currentTarget.value) : undefined,
  };

  return (
    <div className="shop-field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea {...common} rows={3} defaultValue={input.defaultValue} maxLength={input.maxLength} />
      ) : input.type === "password" ? (
        <div className="shop-password">
          <input {...common} {...input} type={shown ? "text" : "password"} />
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-pressed={shown}
            aria-label={t("Mostrar password", "Show password")}
            title={shown ? t("Esconder password", "Hide password") : t("Mostrar password", "Show password")}
          >
            {shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        </div>
      ) : (
        <input {...common} {...input} />
      )}
      {error ? (
        <p className="shop-error" id={`${id}-error`}>
          {t(error.pt, error.en)}
        </p>
      ) : hint ? (
        <p className="shop-hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
