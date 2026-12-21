"use client";

import Image, { type ImageProps } from "next/image";
import { useLang } from "@/components/lang-provider";

type Props = Omit<ImageProps, "alt"> & { alt: { pt: string; en: string } };

/** next/image with alt text in the language the visitor picked. */
export function LocalizedImage({ alt, ...props }: Props) {
  const { t } = useLang();
  return <Image {...props} alt={t(alt.pt, alt.en)} />;
}
