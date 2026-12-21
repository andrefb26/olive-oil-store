import type { Metadata } from "next";
import { LocalizedMetadata } from "@/components/localized-metadata";
import { LocalBusinessJsonLd } from "@/components/structured-data";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";
import { ArrowRight } from "lucide-react";
import { T } from "@/components/lang-provider";
import { ContactForm } from "@/components/contact-form";
import { EmailLink, PhoneLink } from "@/components/contact-links";
import { DirectionsTrigger } from "@/components/directions-popup";
import { HomeContactMap } from "@/components/home-contact-map";
import { FacebookIcon, InstagramIcon } from "@/components/social-icons";
import { WcSplash } from "@/components/wc-sketch";
import { BUSINESS, LOCALITY, OPENING_HOURS, hoursLine } from "@/lib/business";
import { ContactFaq } from "./contact-faq";
import "./contact.css";

export const metadata: Metadata = toPageMetadata(pageMetadata.contact);

export default function ContactPage() {
  return (
    <div className="contact-page">
      <LocalizedMetadata metadata={pageMetadata.contact} />
      <LocalBusinessJsonLd />
      <div className="contact-first-screen">
        <section
          className="contact-intro contact-container"
          aria-labelledby="contact-title"
        >
          <div className="contact-intro-wash" aria-hidden="true">
            <WcSplash
              id="contact-intro-pigment"
              viewBox="0 0 500 400"
              seed={19}
              scale={28}
              numOctaves={3}
              ellipses={[
                {
                  cx: 250,
                  cy: 200,
                  rx: 220,
                  ry: 170,
                  fill: "var(--olive-pale)",
                  opacity: 0.35,
                },
                {
                  cx: 170,
                  cy: 140,
                  rx: 130,
                  ry: 110,
                  fill: "var(--gold-light)",
                  opacity: 0.2,
                },
              ]}
            />
          </div>
          <h1 id="contact-title">
            <T pt="Venha visitar" en="Come and visit" />
            <br />
            <em>
              <T pt="o nosso lagar." en="our mill." />
            </em>
          </h1>
          <p className="contact-lede">
            <T
              pt="Tem perguntas sobre o nosso azeite? Ligue-nos ou escreva-nos."
              en="Do you have questions about our olive oil? Call or write to us."
            />
          </p>
        </section>

        <section className="contact-main contact-container">
          <ContactForm />
          <dl className="contact-details">
            <div>
              <dt>
                <T pt="Telefone" en="Phone" />
              </dt>
              <dd>
                {Object.values(BUSINESS.phones).map((phone) => (
                  <PhoneLink key={phone.e164} number={phone.e164}>
                    {phone.display}
                  </PhoneLink>
                ))}
              </dd>
            </div>
            <div>
              <dt>
                <T pt="Horário" en="Opening hours" />
              </dt>
              <dd>
                {OPENING_HOURS.map((period) => (
                  <span key={period.short.en}>
                    <T {...hoursLine(period)} />
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <EmailLink className="contact-email" />
              </dd>
            </div>
            <div>
              <dt>
                <T pt="Redes sociais" en="Social media" />
              </dt>
              <dd>
                <a
                  className="contact-social"
                  href={BUSINESS.social.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FacebookIcon size={18} cutout="var(--cream)" />
                  Facebook
                </a>
                <a
                  className="contact-social"
                  href={BUSINESS.social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <InstagramIcon size={18} />
                  Instagram
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section
        className="contact-visit"
        aria-labelledby="contact-visit-title"
      >
        <div className="contact-container contact-visit-inner">
          <div className="contact-visit-copy">
            <p className="contact-kicker">
              <T pt="Visite-nos" en="Visit us" />
            </p>
            <h2 id="contact-visit-title">
              <T pt="Estamos em Vale Verde." en="We are in Vale Verde." />
            </h2>
            <address>
              {BUSINESS.address.street}
              <br />
              {BUSINESS.address.postalCode} {LOCALITY}
            </address>
            <DirectionsTrigger className="contact-text-link">
              <T pt="Como chegar" en="Get directions" />
              <ArrowRight size={18} aria-hidden="true" />
            </DirectionsTrigger>
          </div>
          <HomeContactMap interactive />
        </div>
      </section>
      <ContactFaq />
    </div>
  );
}
