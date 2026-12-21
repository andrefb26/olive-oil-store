import type { ReactNode } from "react";
import { LocalizedMetadata } from "@/components/localized-metadata";
import { T } from "@/components/lang-provider";
import type { LocalizedPageMetadata } from "@/lib/page-metadata";
import "./legal-page.css";

export type LegalSection = {
  /** Heading id, for aria-labelledby and for links to the section. */
  id: string;
  title: { pt: string; en: string };
  pt: ReactNode;
  en: ReactNode;
};

/** A page of legal text (terms, privacy): a title and sections, pt and en. */
export function LegalPage({
  metadata,
  title,
  sections,
  children,
}: {
  metadata: LocalizedPageMetadata;
  title: { pt: string; en: string };
  sections: LegalSection[];
  /** Closing lines after the sections, for example the effective date. */
  children?: ReactNode;
}) {
  return (
    <div className="legal-page legal-container">
      <LocalizedMetadata metadata={metadata} />
      <h1>
        <T {...title} />
      </h1>
      {sections.map((section) => (
        <section key={section.id} aria-labelledby={section.id}>
          <h2 id={section.id}>
            <T {...section.title} />
          </h2>
          <T pt={section.pt} en={section.en} />
        </section>
      ))}
      {children}
    </div>
  );
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** An empty line to fill in, as on a paper form. */
export function Blank() {
  return <span className="legal-blank" aria-hidden="true" />;
}
