import {
  BUSINESS,
  MAP_LINKS,
  OPENING_HOURS,
  schemaTime,
} from "@/lib/business";
import { pageMetadata } from "@/lib/page-metadata";
import { SITE_URL } from "@/lib/site-url";

// Schema.org data about the mill for search engines. It reads the same facts
// as the visible pages (src/lib/business.ts), so the two always match.
const { address, geo, social } = BUSINESS;
const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: BUSINESS.name,
  description: pageMetadata.home.pt.description,
  "@id": `${SITE_URL}/#business`,
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo-cossourado.png`,
  image: `${SITE_URL}/images/home/lagar-frente.jpeg`,
  foundingDate: String(BUSINESS.foundingYear),
  founder: { "@type": "Person", name: BUSINESS.founder },
  telephone: BUSINESS.phones.mobile.e164,
  email: BUSINESS.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: address.street,
    postalCode: address.postalCode,
    addressLocality: `${address.parish}, ${address.town}`,
    addressCountry: address.country,
  },
  geo: { "@type": "GeoCoordinates", latitude: geo.lat, longitude: geo.lng },
  hasMap: MAP_LINKS.google,
  openingHoursSpecification: OPENING_HOURS.map((period) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: period.days.length === 1 ? period.days[0] : period.days,
    opens: schemaTime(period.opens),
    closes: schemaTime(period.closes),
  })),
  sameAs: [social.facebook, social.instagram],
};

/** JSON-LD for the mill. A plain script tag, as the Next.js JSON-LD guide recommends. */
export function LocalBusinessJsonLd() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        // Escape "<" so the data can never close the script tag.
        __html: JSON.stringify(localBusiness).replace(/</g, "\\u003c"),
      }}
    />
  );
}
