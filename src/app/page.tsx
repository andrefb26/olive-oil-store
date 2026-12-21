import type { Metadata } from "next";
import { LocalizedMetadata } from "@/components/localized-metadata";
import { LocalBusinessJsonLd } from "@/components/structured-data";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { T } from "@/components/lang-provider";
import { Reveal } from "@/components/reveal";
import { PostcardPile, type PileCardData } from "@/components/postcard-pile";
import { HomeContactMap } from "@/components/home-contact-map";
import { DirectionsTrigger } from "@/components/directions-popup";
import { HomeWatercolorDivider } from "@/components/home-watercolor-divider";
import { WcSplash } from "@/components/wc-sketch";
import { BUSINESS } from "@/lib/business";
import { LocalizedImage } from "@/components/localized-image";
import { ProductShop } from "./product/product-shop";
import "./home.css";

export const metadata: Metadata = toPageMetadata(pageMetadata.home);

const FOUNDING_YEAR = 1971;

// Same photo stack as the history page.
const MEMORIES: PileCardData[] = [
  {
    src: "/images/home/lagar-frente.jpeg",
    caption: {
      pt: "O Lagar de Azeite de Cossourado",
      en: "The Lagar de Azeite de Cossourado",
    },
    label: {
      pt: "O edifício do Lagar de Azeite de Cossourado",
      en: "The Lagar de Azeite de Cossourado building",
    },
  },
  {
    src: "/images/history/familia-e-amigos.jpg",
    caption: { pt: "A família", en: "The family" },
    label: {
      pt: "A família reunida no lagar",
      en: "The family together at the mill",
    },
  },
  {
    src: "/images/home/lagar-decantacao.jpg",
    caption: { pt: "O saber-fazer", en: "The craft" },
    label: {
      pt: "Azeite acabado de extrair a correr para o decantador",
      en: "Freshly extracted olive oil running into the decanter",
    },
  },
];

export default async function HomePage() {
  const yearsOfTradition = new Date().getFullYear() - FOUNDING_YEAR;

  return (
    <>
      <LocalizedMetadata metadata={pageMetadata.home} />
      <LocalBusinessJsonLd />
      {/* The shop comes first; the hero keeps the page's h1. */}
      <div className="oil-page">
        <ProductShop heading="h2" footnote={false} />
      </div>
      <div className="home-page">
        <section className="hero">
          <div className="hero-left">
            <p className="hero-eyebrow">
              <T
                pt="Norte de Portugal · Desde 1971"
                en="North of Portugal · Since 1971"
              />
            </p>
            <h1 className="hero-title">
              <T
                pt={
                  <>
                    {yearsOfTradition} anos de <em>tradição,</em>
                    <br />
                    servidos à mesa.
                  </>
                }
                en={
                  <>
                    {yearsOfTradition} years of <em>tradition,</em>
                    <br />
                    served at the table.
                  </>
                }
              />
            </h1>
            <p className="hero-subtitle">
              <T
                pt={
                  <>
                    Em Cossourado, Barcelos, fazemos azeite com azeitona colhida no Norte de Portugal.
                    <br />
                    Um lagar de família, onde conhecemos cada cliente pelo nome.
                  </>
                }
                en={
                  <>
                    In Cossourado, Barcelos, we make olive oil from olives harvested in the North of Portugal.
                    <br />
                    A family mill, where we know every customer by name.
                  </>
                }
              />
            </p>
            <div className="hero-cta">
              <Link href="/product" className="home-button">
                <T pt="Ver o nosso Azeite" en="See our olive oil" />
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
              <Link href="/contact" className="home-button home-button-outline">
                <T pt="Visite-nos" en="Visit us" />
                <ArrowUpRight aria-hidden="true" size={18} />
              </Link>
            </div>
          </div>
          <div className="hero-right">
            <div className="hero-img-wrap">
              <LocalizedImage
                src="/lagar_home_v3.png"
                alt={{
                  pt: "Aguarela do edifício do Lagar de Azeite de Cossourado, em Barcelos, entre oliveiras",
                  en: "Watercolour of the Lagar de Azeite de Cossourado building in Barcelos, among olive trees",
                }}
                fill
                loading="eager"
                // object-fit: cover draws the photo wider than its box. Up to
                // 1440px this keeps the base widths; wider, it follows the drawn
                // width measured from 1440 to 2560px. Check: bun run check:images
                sizes="(max-width: 990px) 100vw, (max-width: 1440px) 70vw, calc(25vw + 625px)"
                style={{ objectFit: "cover", objectPosition: "80% center" }}
              />
            </div>
          </div>
        </section>

        <section
          className="home-oil home-section"
          aria-labelledby="home-oil-title"
        >
          <HomeWatercolorDivider id="home-oil-edge" />
          <div className="home-container home-split">
            <Reveal className="home-product-stage">
              <div className="home-product-wash" aria-hidden="true">
                <WcSplash
                  id="home-bottle-pigment"
                  viewBox="0 0 600 450"
                  seed={4}
                  scale={32}
                  numOctaves={3}
                  ellipses={[
                    {
                      cx: 285,
                      cy: 245,
                      rx: 230,
                      ry: 155,
                      fill: "var(--olive-pale)",
                      opacity: 0.7,
                    },
                    {
                      cx: 365,
                      cy: 285,
                      rx: 155,
                      ry: 115,
                      fill: "var(--gold-light)",
                      opacity: 0.3,
                    },
                    {
                      cx: 180,
                      cy: 185,
                      rx: 115,
                      ry: 105,
                      fill: "var(--olive-light)",
                      opacity: 0.12,
                    },
                  ]}
                />
              </div>
              <div className="home-bottles">
                <LocalizedImage
                  src="/images/products/bottle-075l.png"
                  alt={{
                    pt: "Garrafa de 0,75 L de azeite virgem Lagar de Azeite de Cossourado",
                    en: "0.75 L bottle of Lagar de Azeite de Cossourado virgin olive oil",
                  }}
                  width={245}
                  height={1176}
                  // Layout widths of the three bottles, measured from 360 to
                  // 2560px. Check: bun run check:images
                  sizes="(max-width: 528px) 13vw, 80px"
                  className="home-bottle home-bottle-075"
                />
                <LocalizedImage
                  src="/images/products/bottle-2l.png"
                  alt={{
                    pt: "Garrafa de 2 L de azeite virgem Lagar de Azeite de Cossourado",
                    en: "2 L bottle of Lagar de Azeite de Cossourado virgin olive oil",
                  }}
                  width={374}
                  height={1175}
                  sizes="(max-width: 528px) 21vw, 132px"
                  className="home-bottle home-bottle-2l"
                />
                <LocalizedImage
                  src="/images/products/jug-5l.png"
                  alt={{
                    pt: "Garrafão de 5 L de azeite virgem Lagar de Azeite de Cossourado",
                    en: "5 L jug of Lagar de Azeite de Cossourado virgin olive oil",
                  }}
                  width={895}
                  height={1176}
                  sizes="(max-width: 528px) 46vw, 285px"
                  className="home-bottle home-bottle-5l"
                />
              </div>
            </Reveal>
            <Reveal className="home-copy">
              <p className="home-kicker">
                <T pt="O nosso produto" en="Our product" />
              </p>
              <h2 id="home-oil-title">
                <T
                  pt="De Barcelos, para a sua mesa."
                  en="From Barcelos to your table."
                />
              </h2>
              <p className="home-description">
                <T
                  pt="Nasce de azeitonas do Norte de Portugal, colhidas e transformadas com cuidado no nosso lagar. O resultado é um azeite singular, suave e sempre consistente, um aliado natural de uma alimentação saudável. Temos azeite virgem, para cozinhar, temperar ou servir à mesa, em todas as ocasiões."
                  en="It begins with olives from the North of Portugal, harvested and pressed with care at our mill. The result is a singular olive oil, smooth and always consistent, a natural ally of a healthy diet. We make virgin olive oil for cooking, dressing or serving at the table, for every occasion."
                />
              </p>
              <Link href="/product" className="home-text-link">
                <span>
                  <T
                    pt="Conheça o nosso azeite em detalhe"
                    en="Explore our olive oil in detail"
                  />
                </span>
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </Reveal>
          </div>
        </section>

        <section
          className="home-history home-section"
          aria-labelledby="home-history-title"
        >
          <HomeWatercolorDivider id="home-history-edge" flipped wash={false} />
          <div className="home-section-art" aria-hidden="true">
            <WcSplash
              id="home-history-pigment"
              className="home-history-pigment"
              viewBox="0 0 600 500"
              seed={11}
              scale={36}
              numOctaves={3}
              ellipses={[
                {
                  cx: 330,
                  cy: 250,
                  rx: 210,
                  ry: 170,
                  fill: "var(--gold-light)",
                  opacity: 0.3,
                },
                {
                  cx: 235,
                  cy: 300,
                  rx: 180,
                  ry: 120,
                  fill: "var(--olive-pale)",
                  opacity: 0.5,
                },
              ]}
            />
          </div>
          <div className="home-container home-split">
            <Reveal className="home-copy">
              <p className="home-kicker">
                <T pt="A nossa história" en="Our story" />
              </p>
              <h2 id="home-history-title">
                <T
                  pt="Um lagar com muitos anos de história."
                  en="A mill with many years of history."
                />
              </h2>
              <p className="home-description">
                <T
                  pt={`Em 1971, Fernando Baptista fundou o lagar em Cossourado para valorizar a azeitona da região e dar força à economia local. Ao fim de ${yearsOfTradition} anos ao lado da comunidade, é hoje a sua família que mantém vivo um dos poucos lagares da região. Modernizámos o equipamento, mas guardamos as mesmas tradições e a mesma proximidade com quem nos procura.`}
                  en={`In 1971, Fernando Baptista founded the mill in Cossourado to make the most of the region's olives and help the local economy move forward. After ${yearsOfTradition} years alongside the community, his family now keeps alive one of the few mills left in the region. We have modernised the equipment, but we keep the same traditions and the same close contact with everyone who comes to us.`}
                />
              </p>
              <Link href="/history" className="home-text-link">
                <span>
                  <T pt="Conheça a nossa história" en="Discover our story" />
                </span>
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </Reveal>
            <Reveal className="home-album">
              <PostcardPile
                cards={MEMORIES}
                // Drawn photo widths (object-fit: cover), measured from 360 to
                // 2560px. From 991 to 1725px it keeps the base 40vw, a little
                // under the drawn width. Check: bun run check:images
                photoSizes="(max-width: 700px) 90vw, (max-width: 990px) 660px, (max-width: 1725px) 40vw, 690px"
              />
            </Reveal>
          </div>
        </section>

        <section
          className="home-contact home-section"
          aria-labelledby="home-contact-title"
        >
          <HomeWatercolorDivider id="home-contact-edge" wash={false} />
          <div className="home-section-art" aria-hidden="true">
            <WcSplash
              id="home-contact-pigment"
              className="home-contact-pigment"
              viewBox="0 0 500 400"
              seed={6}
              scale={28}
              numOctaves={3}
              ellipses={[
                {
                  cx: 230,
                  cy: 230,
                  rx: 200,
                  ry: 140,
                  fill: "var(--gold-light)",
                  opacity: 0.25,
                },
                {
                  cx: 320,
                  cy: 160,
                  rx: 140,
                  ry: 120,
                  fill: "var(--olive-pale)",
                  opacity: 0.4,
                },
              ]}
            />
          </div>
          <Reveal className="home-container home-contact-inner">
            <div className="home-copy">
              <p className="home-kicker">
                <T pt="Fale connosco" en="Get in touch" />
              </p>
              <h2 id="home-contact-title">
                <T
                  pt="O gosto pelo azeite aproxima-nos."
                  en="Olive oil brings us together."
                />
              </h2>
              <div className="home-contact-actions">
                <div className="home-contact-action">
                  <p className="home-description">
                    <T
                      pt="Venha conhecer o lagar e provar o nosso azeite."
                      en={"Come and see the mill and taste our olive\u00a0oil."}
                    />
                  </p>
                  <DirectionsTrigger className="home-text-link home-contact-directions">
                    <span className="home-contact-address">
                      {BUSINESS.address.street}, {BUSINESS.address.town}
                    </span>
                    <span className="home-contact-directions-label">
                      <T pt="Como chegar" en="Get directions" />
                      <ArrowRight aria-hidden="true" size={18} />
                    </span>
                  </DirectionsTrigger>
                </div>
                <div className="home-contact-action">
                  <p className="home-description">
                    <T
                      pt={
                        <>
                          Quer falar connosco? Ligue-nos ou{" "}
                          <span className="home-nowrap">envie-nos</span> uma
                          mensagem.
                        </>
                      }
                      en={"Want to talk to us? Call us or send us a\u00a0message."}
                    />
                  </p>
                  <Link href="/contact" className="home-text-link">
                    <T pt="Contactar-nos" en="Contact us" />
                    <ArrowRight aria-hidden="true" size={18} />
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
          <HomeContactMap />
        </section>
      </div>
    </>
  );
}
