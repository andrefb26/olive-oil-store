import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { T } from "@/components/lang-provider";
import { ProductPhoto } from "./product-photo";
import { ProductBuy, loadShopProducts } from "./product-buy";
import { ProductFacts } from "./product-facts";
import "./product.css";

const products = [
  {
    // Matches Product.slug in the database (prices, stock, cart). The slug is
    // historical: the label says Azeite Virgem, and carts still hold this key.
    slug: "azeite-virgem-extra-075l",
    name: ["Azeite Virgem", "Virgin Olive Oil"],
    size: "0,75 L",
    enSize: "0.75 L",
    title: ["Na mão ou na mesa.", "In your hand or at the table."],
    description: [
      "Perfeito para temperar, dar o toque final ou oferecer como presente.",
      "Perfect for dressing, finishing a dish, or giving as a gift.",
    ],
    photo: "bottle-075l",
    alt: [
      "Garrafa de 0,75 L de azeite virgem Lagar de Azeite de Cossourado",
      "0.75 L bottle of Lagar de Azeite de Cossourado virgin olive oil",
    ],
  },
  {
    slug: "azeite-virgem-2l",
    name: ["Azeite Virgem", "Virgin Olive Oil"],
    size: "2 L",
    enSize: "2 L",
    title: ["Na sua cozinha, todos os dias.", "In your kitchen, every day."],
    description: [
      "Um formato para quem gosta de ter o azeite sempre por perto enquanto cozinha.",
      "A size for those who like to keep olive oil close at hand while cooking.",
    ],
    photo: "bottle-2l",
    alt: [
      "Garrafa de 2 L de azeite virgem Lagar de Azeite de Cossourado",
      "2 L bottle of Lagar de Azeite de Cossourado virgin olive oil",
    ],
  },
  {
    slug: "azeite-virgem-5l",
    name: ["Azeite Virgem", "Virgin Olive Oil"],
    size: "5 L",
    enSize: "5 L",
    title: ["Para uma casa cheia.", "For a busy kitchen."],
    description: [
      "Para as famílias onde o azeite faz parte de todas as refeições e momentos à mesa.",
      "For families where olive oil is part of every meal and moment around the table.",
    ],
    photo: "jug-5l",
    alt: [
      "Garrafão de 5 L de azeite virgem Lagar de Azeite de Cossourado",
      "5 L jug of Lagar de Azeite de Cossourado virgin olive oil",
    ],
  },
] as const;

/**
 * The shop: headline and the three products with live prices and the cart
 * button. Shown first on the home page and on /product. The home page has its
 * own h1 (the hero), so there it passes heading="h2".
 */
export async function ProductShop({
  heading: Heading = "h1",
  footnote = true,
}: {
  heading?: "h1" | "h2";
  /** The line that leads into the production process, which only /product has. */
  footnote?: boolean;
}) {
  const shop = await loadShopProducts(products.map((p) => p.slug));
  return (
    <>
      <section className="oil-intro oil-container" aria-labelledby="oil-title">
        <Image
          src="/images/products/olive_tree_branch.png"
          alt=""
          aria-hidden="true"
          width={1920}
          height={819}
          // CSS width is min(53vw, 56.25rem). The root font size is 110%, so
          // 56.25rem is 61.875em here (sizes em = the default font size).
          sizes="(max-width: 116.75em) 53vw, 61.875em"
          // Above the fold, but never the LCP: the nav logo is. Eager at
          // normal priority, so it does not compete with the logo.
          loading="eager"
          className="oil-intro-branch"
        />
        <Heading id="oil-title">
          <T pt="Da nossa terra," en="From our land," />
          <br />
          <em>
            <T pt="para a sua mesa." en="to your table." />
          </em>
        </Heading>
        <div className="oil-intro-bottom">
          <p>
            <T
              pt="Três formatos, o mesmo sabor. Escolha o que faz sentido para si."
              en="Three sizes, the same flavour. Choose the one that suits you."
            />
          </p>
          <a className="oil-text-link" href="/product#production">
            <T pt="Conheça o nosso processo" en="Discover our process" />
            <ArrowDown size={17} aria-hidden="true" />
          </a>
        </div>
      </section>

      <section
        className="oil-products oil-container"
        aria-label="0.75 L, 2 L, 5 L"
      >
        <div className="oil-product-grid">
          {products.map((product, index) => (
            <article className="oil-product-card" key={product.size}>
              <div className={`oil-product-image oil-product-image-${index}`}>
                <span className="oil-product-index">
                  <T pt={product.name[0]} en={product.name[1]} />
                </span>
                <ProductPhoto name={product.photo} alt={product.alt} />
                <span className="oil-size">
                  <T pt={product.size} en={product.enSize} />
                </span>
              </div>
              <div className="oil-product-copy">
                <h2>
                  <T pt={product.title[0]} en={product.title[1]} />
                </h2>
                <p>
                  <T pt={product.description[0]} en={product.description[1]} />
                </p>
                <ProductBuy product={shop.get(product.slug)} />
              </div>
              <ProductFacts size={product.size} enSize={product.enSize} />
            </article>
          ))}
        </div>
        {footnote && (
          <p className="oil-product-footnote">
            <T
              pt="Por detrás de cada garrafa, há um longo processo que começa no olival."
              en="Behind every bottle is a long process that begins in the olive grove."
            />
          </p>
        )}
      </section>
    </>
  );
}
