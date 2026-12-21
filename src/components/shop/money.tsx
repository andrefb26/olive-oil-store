import { T } from "@/components/lang-provider";
import { formatMoney } from "@/lib/shop/money";
import type { Bilingual } from "@/lib/shop/labels";

/** An amount in the visitor's language ("12,50 €" / "€12.50"). */
export function Money({ cents }: { cents: number }) {
  return <T pt={formatMoney(cents, "pt")} en={formatMoney(cents, "en")} />;
}

/** A server-produced bilingual message. */
export function Msg({ text }: { text: Bilingual | null | undefined }) {
  if (!text) return null;
  return <T pt={text.pt} en={text.en} />;
}
