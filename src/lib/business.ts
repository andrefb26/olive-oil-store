// Facts about the mill, in one place. The pages, the map, the directions
// links and the search engine data (structured-data.tsx) all read them here.

import type { Lang } from "@/components/lang-provider";

type Localized = Record<Lang, string>;

export const BUSINESS = {
  name: "Lagar de Azeite de Cossourado",
  foundingYear: 1971,
  founder: "Fernando Baptista",
  /** The official address. The contact form also sends its messages here. */
  email: "geral@lagar-demo.example",
  phones: {
    mobile: { e164: "+351910000000", display: "+351 910 000 000" },
    landline: { e164: "+351210000001", display: "+351 210 000 001" },
  },
  address: {
    street: "Rua do Exemplo 1",
    postalCode: "4750-000",
    parish: "Cossourado",
    town: "Barcelos",
    country: "PT",
  },
  geo: { lat: 41.5, lng: -8.6 },
  googlePlaceId: "PLACE_ID_PLACEHOLDER",
  social: {
    facebook: "https://www.facebook.com/",
    instagram: "https://www.instagram.com/",
  },
} as const;

const { geo } = BUSINESS;

/** Locality line as the site writes it: "Cossourado-Barcelos". */
export const LOCALITY = `${BUSINESS.address.parish}-${BUSINESS.address.town}`;

export const MAP_LINKS = {
  google: `https://www.google.com/maps/search/?api=1&query=${geo.lat},${geo.lng}&query_place_id=${BUSINESS.googlePlaceId}`,
  apple: `https://maps.apple.com/?ll=${geo.lat},${geo.lng}&q=Lagar+de+Azeite+Cossourado`,
  waze: `https://waze.com/ul?ll=${geo.lat},${geo.lng}&navigate=yes`,
};

type DayName =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

type OpeningPeriod = {
  days: DayName[];
  /** Short day range, for example "Seg–Sex". */
  short: Localized;
  /** Day range inside a sentence, for example "de segunda a sexta-feira". */
  long: Localized;
  /** 24-hour clock, "HH:MM". */
  opens: string;
  closes: string;
};

export const OPENING_HOURS: OpeningPeriod[] = [
  {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    short: { pt: "Seg–Sex", en: "Mon–Fri" },
    long: { pt: "de segunda a sexta-feira", en: "Monday to Friday" },
    opens: "09:00",
    closes: "18:00",
  },
  {
    days: ["Saturday"],
    short: { pt: "Sáb", en: "Sat" },
    long: { pt: "ao sábado", en: "Saturday" },
    opens: "09:30",
    closes: "12:00",
  },
];

/** "09:30" as "9h30" (pt) or "9:30am" (en). Whole hours drop the minutes. */
const time: Record<Lang, (hhmm: string) => string> = {
  pt: (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  },
  en: (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    const minutes = m ? `:${String(m).padStart(2, "0")}` : "";
    return `${h % 12 || 12}${minutes}${h < 12 ? "am" : "pm"}`;
  },
};

/** One period as a short line: "Seg–Sex, 9h–18h" or "Mon–Fri, 9am–6pm". */
export function hoursLine(period: OpeningPeriod): Localized {
  const line = (lang: Lang) =>
    `${period.short[lang]}, ${time[lang](period.opens)}–${time[lang](period.closes)}`;
  return { pt: line("pt"), en: line("en") };
}

/**
 * All periods in one sentence: "de segunda a sexta-feira, das 9h às 18h, e
 * ao sábado, das 9h30 às 12h." or "Monday to Friday, 9am to 6pm, and
 * Saturday, 9:30am to 12pm."
 */
export const HOURS_SENTENCE: Localized = {
  pt:
    OPENING_HOURS.map(
      (p) => `${p.long.pt}, das ${time.pt(p.opens)} às ${time.pt(p.closes)}`,
    ).join(", e ") + ".",
  en:
    OPENING_HOURS.map(
      (p) => `${p.long.en}, ${time.en(p.opens)} to ${time.en(p.closes)}`,
    ).join(", and ") + ".",
};

/** "09:30:00" form for schema.org opening hours. */
export function schemaTime(hhmm: string): string {
  return `${hhmm}:00`;
}
