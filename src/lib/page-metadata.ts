import type { Metadata } from "next";

export type LocalizedPageMetadata = {
  /** Route of the page, used for its canonical URL. */
  path: string;
  pt: { title: string; description: string };
  en: { title: string; description: string };
};

export const pageMetadata = {
  home: {
    path: "/",
    pt: {
      title: "Lagar do Vale Verde | Azeite Virgem em Vila Exemplo",
      description:
        "Conheça o Lagar do Vale Verde, em Vila Exemplo. Produzimos azeite desde 1985. Descubra os nossos produtos e visite-nos.",
    },
    en: {
      title: "Lagar do Vale Verde | Virgin Olive Oil in Vila Exemplo",
      description:
        "Discover Lagar do Vale Verde in Vila Exemplo. We have produced olive oil since 1985. Explore our products and visit us.",
    },
  },
  product: {
    path: "/product",
    pt: {
      title: "Azeite Virgem | Lagar do Vale Verde",
      description:
        "Azeite virgem em garrafas de 0,75 L e em formatos de 2 L e 5 L. Compre online, com entrega em Portugal continental ou levantamento no lagar.",
    },
    en: {
      title: "Virgin Olive Oil | Lagar do Vale Verde",
      description:
        "Virgin olive oil in 0.75 L bottles and in 2 L and 5 L sizes. Buy online, with delivery in mainland Portugal or pickup at the mill.",
    },
  },
  history: {
    path: "/history",
    pt: {
      title: "A Nossa História desde 1985 | Lagar do Vale Verde",
      description:
        "Conheça a história do Lagar do Vale Verde, fundado em 1985, e da família que mantém viva esta tradição.",
    },
    en: {
      title: "Our History Since 1985 | Lagar do Vale Verde",
      description:
        "Discover the history of Lagar do Vale Verde, founded in 1985, and the family that keeps this tradition alive.",
    },
  },
  contact: {
    path: "/contact",
    pt: {
      title: "Contactos e Horário | Lagar do Vale Verde",
      description:
        "Consulte o horário, os contactos e a localização do nosso lagar em Vale Verde, Vila Exemplo. Fale connosco.",
    },
    en: {
      title: "Contact Details and Opening Hours | Lagar do Vale Verde",
      description:
        "Find opening hours, contact details, and directions to our mill in Vale Verde, Vila Exemplo. Get in touch.",
    },
  },
  terms: {
    path: "/terms",
    pt: {
      title: "Termos e Condições de Venda | Lagar do Vale Verde",
      description:
        "Condições das compras de azeite no site do Lagar do Vale Verde: encomendas, pagamento, entregas e livre resolução.",
    },
    en: {
      title: "Terms and Conditions of Sale | Lagar do Vale Verde",
      description:
        "Terms for olive oil purchases on the Lagar do Vale Verde website: orders, payment, delivery, and the right of withdrawal.",
    },
  },
  privacy: {
    path: "/privacy",
    pt: {
      title: "Política de Privacidade | Lagar do Vale Verde",
      description:
        "Como o Lagar do Vale Verde usa e protege os seus dados pessoais, e como pode exercer os seus direitos.",
    },
    en: {
      title: "Privacy Policy | Lagar do Vale Verde",
      description:
        "How Lagar do Vale Verde uses and protects your personal data, and how you can exercise your rights.",
    },
  },
} satisfies Record<string, LocalizedPageMetadata>;

/**
 * Server metadata in Portuguese, including the title and text of link previews.
 * Relative URLs resolve against metadataBase in the root layout.
 */
export function toPageMetadata({ path, pt }: LocalizedPageMetadata): Metadata {
  return {
    ...pt,
    alternates: { canonical: path },
    openGraph: {
      ...pt,
      url: path,
      images: [shareImage],
      siteName: "Lagar do Vale Verde",
      locale: "pt_PT",
      type: "website",
    },
    twitter: { card: "summary_large_image", ...pt, images: [shareImageX] },
  };
}

// Same picture for every page: the three bottles on a kitchen counter.
// Most apps show 1.91:1 cards; X shows 2:1, so it gets its own crop.
const shareImageAlt =
  "Garrafas de 0,75 L, 2 L e 5 L de azeite do Lagar do Vale Verde";
const shareImage = {
  url: "/images/share-preview.jpg",
  width: 1200,
  height: 630,
  alt: shareImageAlt,
};
const shareImageX = {
  url: "/images/share-preview-x.jpg",
  width: 1200,
  height: 600,
  alt: shareImageAlt,
};
