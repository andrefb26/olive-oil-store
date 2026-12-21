"use client";

import type { ComponentProps } from "react";
import { useLang } from "@/components/lang-provider";
import type { Bilingual } from "@/lib/shop/labels";

/** An input whose placeholder follows the site language. */
export function LocalizedInput({ placeholder, ...props }: Omit<ComponentProps<"input">, "placeholder"> & { placeholder: Bilingual }) {
  const { lang } = useLang();
  return <input {...props} placeholder={placeholder[lang]} />;
}
