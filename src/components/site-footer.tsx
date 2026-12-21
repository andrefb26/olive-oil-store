"use client";

import Link from "next/link";
import Image from "next/image";
import { T } from "@/components/lang-provider";
import { DirectionsTrigger } from "@/components/directions-popup";
import { PhoneLink } from "@/components/contact-links";
import { HomeWatercolorDivider } from "@/components/home-watercolor-divider";
import { FacebookIcon, InstagramIcon } from "@/components/social-icons";
import { CookiePreferencesButton } from "@/components/cookie-consent";
import { BUSINESS, LOCALITY, OPENING_HOURS, hoursLine } from "@/lib/business";
import "./site-footer.css";

const { foundingYear, founder, phones, address, social } = BUSINESS;

// The street name and number stay together on one line: "Rua da" may wrap,
// "Exemplo 1," may not.
const streetBreak = address.street.lastIndexOf(
  " ",
  address.street.lastIndexOf(" ") - 1,
);
const streetStart = address.street.slice(0, streetBreak);
const streetEnd = address.street.slice(streetBreak + 1);

export function SiteFooter() {
  const currentYear = new Date().getFullYear();
  const yearsOpen = currentYear - foundingYear;

  return (
    <footer className="site-footer harvest-footer">
      <div className="footer-wave" aria-hidden="true">
        <HomeWatercolorDivider id="site-footer-edge" flipped />
      </div>
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Link href="/" className="footer-logo" aria-label="Lagar de Azeite de Cossourado">
              <Image
                className="footer-logo-image"
                src="/images/logo-cossourado.png"
                alt=""
                width={453}
                height={220}
                sizes="242px"
              />
            </Link>
            <p className="footer-tagline">
              <T
                pt={`Fundado em ${foundingYear} por ${founder}, o ${BUSINESS.name} é hoje conduzido pela sua família.\nHá ${yearsOpen} anos que fazemos azeite com azeitona colhida no Norte de Portugal. Conhecemos cada produtor e cliente pelo nome, e cada garrafa leva o sabor desta região.`}
                en={`Founded in ${foundingYear} by ${founder}, ${BUSINESS.name} is now run by his family.\nFor ${yearsOpen} years, we have made olive oil from olives harvested in the North of Portugal. We know every producer and customer by name, and every bottle carries the taste of this region.`}
              />
            </p>
            <div className="footer-socials">
              <a
                className="footer-social"
                href={social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
              >
                <FacebookIcon size={22} cutout="var(--footer-sky)" />
              </a>
              <a
                className="footer-social"
                href={social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
              >
                <InstagramIcon size={22} />
              </a>
            </div>
          </div>
          <div className="footer-nav">
            <div className="footer-col">
              <p className="footer-col-title">
                <T pt="Explore o lagar" en="Explore the mill" />
              </p>
              <ul className="footer-links">
                <li>
                  <Link href="/">
                    <T pt="Início" en="Home" />
                  </Link>
                </li>
                <li>
                  <Link href="/product">
                    <T pt="Produto" en="Product" />
                  </Link>
                </li>
                <li>
                  <Link href="/history">
                    <T pt="História" en="History" />
                  </Link>
                </li>
                <li>
                  <Link href="/contact">
                    <T pt="Contactos" en="Contact" />
                  </Link>
                </li>
              </ul>
            </div>
            <div className="footer-col">
              <p className="footer-col-title">
                <T pt="Visite-nos" en="Visit us" />
              </p>
              <ul className="footer-links footer-visit">
                <li className="footer-group">
                  {Object.values(phones).map((phone) => (
                    <PhoneLink key={phone.e164} number={phone.e164}>
                      {phone.display}
                    </PhoneLink>
                  ))}
                </li>
                <li className="footer-group footer-hours">
                  {OPENING_HOURS.map((period) => (
                    <span key={period.short.en}>
                      <T {...hoursLine(period)} />
                    </span>
                  ))}
                </li>
                <li>
                  <DirectionsTrigger className="footer-address-btn">
                    {streetStart}{" "}
                    <span className="footer-nowrap">{streetEnd},</span>
                    <br />
                    <span className="footer-nowrap">{address.postalCode}</span>{" "}
                    <span className="footer-nowrap">{LOCALITY}</span>
                  </DirectionsTrigger>
                </li>
              </ul>
            </div>
          </div>
          <p className="footer-copy">
            <span>© Lagar de Azeite de Cossourado · {currentYear}</span>
            <span className="footer-legal">
              <Link href="/terms">
                <T pt="Termos e condições" en="Terms and conditions" />
              </Link>
              <Link href="/privacy">
                <T pt="Política de privacidade" en="Privacy policy" />
              </Link>
              <CookiePreferencesButton>
                <T pt="Preferências de cookies" en="Cookie preferences" />
              </CookiePreferencesButton>
              {/* The online withdrawal function (Directive 2023/2673): one click from every page. */}
              <Link href="/withdrawal">
                <T pt="Resolver o contrato aqui" en="Withdraw from contract here" />
              </Link>
              {/* Required on every Portuguese business website (DL 156/2005, as amended by DL 74/2017). */}
              <a href="https://www.livroreclamacoes.pt/inicio" target="_blank" rel="noopener noreferrer">
                <T pt="Livro de Reclamações" en="Complaints Book" />
              </a>
            </span>
          </p>
        </div>
      </div>
      <div className="footer-harvest-art" aria-hidden="true">
        <Image
          src="/images/footer-olive-harvest-v4.png"
          alt=""
          width={2048}
          height={750}
          sizes="100vw"
          className="footer-harvest-image"
        />
      </div>
    </footer>
  );
}
