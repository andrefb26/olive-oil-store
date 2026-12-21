import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { T } from "@/components/lang-provider";
import { BUSINESS, HOURS_SENTENCE } from "@/lib/business";

const questions = [
  {
    id: "location",
    question: {
      pt: "Onde posso comprar o vosso Azeite?",
      en: "Where can I buy your olive oil?",
    },
    answer: {
      pt: `Na nossa loja online, na página Produto, ou diretamente no ${BUSINESS.name}, ${HOURS_SENTENCE.pt}`,
      en: `In our online shop, on the Product page, or directly at ${BUSINESS.name}, ${HOURS_SENTENCE.en}`,
    },
  },
  {
    id: "delivery",
    question: {
      pt: "Fazem envios de azeite?",
      en: "Do you ship olive oil?",
    },
    answer: {
      pt: "Sim, para Portugal continental, pelos CTT. Os portes aparecem no checkout, depois de indicar o código postal. Também pode levantar a encomenda no lagar, sem custos. Para a Madeira, os Açores ou o estrangeiro, contacte-nos.",
      en: "Yes, to mainland Portugal, by CTT. The shipping cost shows at checkout once you enter your postal code. You can also collect your order at the mill for free. For Madeira, the Azores or abroad, please contact us.",
    },
  },
  {
    id: "formats",
    question: {
      pt: "Que tipos de azeite e formatos estão disponíveis?",
      en: "Which olive oils and bottle sizes are available?",
    },
    answer: {
      pt: "Temos azeite virgem em garrafas de 0,75 L e em embalagens de 2 L e 5 L.",
      en: "We have virgin olive oil in 0.75 L bottles and in 2 L and 5 L containers.",
    },
  },
  {
    id: "grades",
    question: {
      pt: "Qual a diferença entre Virgem e Virgem Extra?",
      en: "What is the difference between virgin and extra virgin?",
    },
    answer: {
      pt: "A principal diferença está na acidez. O virgem extra tem acidez até 0,8% e não tem defeitos de sabor. É o mais indicado para usar em cru, em saladas, no pão ou a finalizar pratos. O virgem tem acidez até 2% e é muito bom para cozinhar, assar e refogar.",
      en: "The main difference is acidity. Extra virgin has an acidity of up to 0.8% and no flavour defects. It is best used raw: on salads, on bread or to finish a dish. Virgin has an acidity of up to 2% and is very good for cooking, roasting and sautéing.",
    },
  },
  {
    id: "origin",
    question: {
      pt: "De onde vem a azeitona do vosso azeite?",
      en: "Where do the olives for your oil come from?",
    },
    answer: {
      pt: "A nossa azeitona vem de produtores locais de Vila Exemplo e da região Norte, mas também recolhemos azeitona de Trás-os-Montes, que complementa a azeitona desta região.",
      en: "Our olives come from local producers in Vila Exemplo and the northern region, but we also collect olives from Trás-os-Montes to complement the olives from this region.",
    },
  },
  {
    id: "producers",
    question: {
      pt: "Sou produtor, como funciona a recolha da azeitona?",
      en: "I am a producer. How does olive collection work?",
    },
    answer: {
      pt: "Durante a Campanha Anual transformamos a sua azeitona em azeite. A campanha não tem data fixa, mas costuma começar por volta de outubro. Ligue-nos para saber a data e marcar uma hora. Traz a azeitona e leva o seu azeite no mesmo dia.",
      en: "During our annual pressing season, we turn your olives into olive oil. The season has no fixed date, but it usually starts around October. Call us to find out the date and book a time. You bring your olives and take your olive oil home the same day.",
    },
  },
];

export function ContactFaq() {
  return (
    <section className="contact-faq" aria-labelledby="contact-faq-title">
      <div className="contact-container contact-faq-inner">
        <div className="contact-faq-intro">
          <h2 id="contact-faq-title">
            <T pt="Perguntas frequentes." en="Frequently asked questions." />
          </h2>
          <p>
            <T
              pt="Algumas respostas para conhecer o nosso azeite e preparar a sua visita ao lagar."
              en="A few answers to help you get to know our olive oil and plan your visit to the mill."
            />
          </p>
        </div>
        <div className="contact-faq-list">
          {questions.map(({ id, question, answer }) => (
            <details className="contact-faq-item" key={id}>
              <summary>
                <span>
                  <T pt={question.pt} en={question.en} />
                </span>
                <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <div className="contact-faq-answer">
                <p>
                  <T pt={answer.pt} en={answer.en} />
                </p>
                {(id === "location" || id === "formats" || id === "grades") && (
                  <Link href="/product" className="contact-text-link">
                    <T pt="Conheça o nosso azeite" en="Explore our olive oil" />
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                )}
                {id === "producers" && (
                  <p>
                    <T pt="Siga-nos no " en="Follow us on " />
                    <a href={BUSINESS.social.facebook} target="_blank" rel="noopener noreferrer">
                      Facebook
                    </a>
                    <T pt=" e " en=" and " />
                    <a href={BUSINESS.social.instagram} target="_blank" rel="noopener noreferrer">
                      Instagram
                    </a>
                    <T
                      pt=" para estar a par das novidades."
                      en=" to keep up with the latest news."
                    />
                  </p>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
