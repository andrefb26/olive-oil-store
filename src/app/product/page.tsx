import type { Metadata } from "next";
import { LocalizedMetadata } from "@/components/localized-metadata";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { T } from "@/components/lang-provider";
import { MAP_LINKS } from "@/lib/business";
import { ProductProcess } from "./process";
import { CustomerVoices } from "./customer-voices";
import { MediaCoverage } from "./media-coverage";
import { OilUses } from "./oil-uses";
import { ProductionEdge } from "./production-edge";
import { ProductShop } from "./product-shop";
import "./product.css";

export const metadata: Metadata = toPageMetadata(pageMetadata.product);

export default function ProductPage() {
  return (
    <div className="oil-page">
      <LocalizedMetadata metadata={pageMetadata.product} />
      <ProductShop />

      <div className="oil-production-wrap">
        <ProductionEdge />
        <section
          id="production"
          className="oil-production oil-section"
          aria-labelledby="production-title"
        >
          <div className="oil-container">
            <h2 id="production-title" className="sr-only">
              <T pt="Da colheita à garrafa." en="From harvest to bottle." />
            </h2>
            <ProductProcess />
          </div>
        </section>
      </div>

      <section
        className="oil-everyday oil-section oil-container"
        aria-labelledby="everyday-title"
      >
        <h2 id="everyday-title" className="oil-kicker">
          <T pt="Os benefícios do azeite" en="The benefits of olive oil" />
        </h2>
        <OilUses />
      </section>

      <section className="oil-stories oil-section" aria-label="Cossourado">
        <div className="oil-container oil-stories-grid">
          <div className="oil-media">
            <p className="oil-kicker">
              <T pt="Nos media" en="In the media" />
            </p>
            <MediaCoverage />
          </div>
          <div className="oil-customer">
            <p className="oil-kicker">
              <T
                pt="O que dizem os nossos clientes"
                en="What our customers say"
              />
            </p>
            <CustomerVoices />
          </div>
        </div>
      </section>

      <section
        className="oil-contact oil-container"
        aria-labelledby="oil-contact-title"
      >
        <p className="oil-kicker">
          <T pt="Gostou do que viu?" en="Liked what you saw?" />
        </p>
        <h2 id="oil-contact-title">
          <T pt="Faça-nos uma visita." en="Come and visit us." />
        </h2>
        <p>
          <T
            pt="Venha ver um dos poucos lagares da região minhota e provar o nosso azeite."
            en="Come and see one of the few olive mills in the Minho, and taste our oil."
          />
        </p>
        <div className="oil-contact-actions">
          <Link href="/contact" className="oil-button oil-button-outline">
            <T pt="Contactos" en="Contacts" />
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <a
            href={MAP_LINKS.google}
            className="oil-button"
            target="_blank"
            rel="noopener noreferrer"
          >
            <T pt="Ver no mapa" en="View on map" />
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
