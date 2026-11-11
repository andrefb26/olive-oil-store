"use strict";

// Aplicação Express do Lagar Exemplo.
//
// O Eleventy continua a gerar as páginas de conteúdo e os assets para _site/;
// este servidor serve esses ficheiros e trata de tudo o que precisa de dados
// vivos ou de sessão (loja, carrinho, checkout, contas e painéis).

const path = require("path");
const express = require("express");
const nunjucks = require("nunjucks");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const config = require("./config");
const site = require("../src/_data/site.json");
const carrossel = require("../src/_data/carrossel.json");
const { formatar } = require("./lib/dinheiro");
const { carregarUtilizador } = require("./middleware/autenticacao");
const csrf = require("./middleware/csrf");

const RAIZ = path.join(__dirname, "..");

function criarApp() {
  const app = express();

  app.set("trust proxy", 1);

  // --- Webhook da Stripe: ANTES DE TUDO ------------------------------------
  // express.raw preserva o corpo cru, que é o que a verificação de assinatura
  // precisa. Ver o comentário no topo de rotas/webhooks/stripe.js para a lista
  // completa do que tem de ficar abaixo desta linha e porquê.
  app.use(
    "/webhooks/stripe",
    express.raw({ type: "application/json", limit: "1mb" }),
    require("./rotas/webhooks/stripe")
  );

  // O Ifthenpay não assina o corpo (autentica com chave anti-phishing), por
  // isso não precisa do corpo cru — mas fica aqui pelas mesmas razões que o
  // da Stripe: sem CSRF, sem sessão e sem limitador de pedidos.
  app.use("/webhooks/ifthenpay", require("./rotas/webhooks/ifthenpay"));

  // --- Vistas -------------------------------------------------------------
  // Os macros do Eleventy (botão, cartão de produto, grelha, header, footer)
  // são reutilizados tal como estão: basta incluir src/_includes nos caminhos.
  const ambiente = nunjucks.configure(
    [path.join(__dirname, "vistas"), path.join(RAIZ, "src", "_includes")],
    // O watch mantém um observador de ficheiros aberto — nos testes
    // impediria o processo de terminar.
    { autoescape: true, express: app, watch: !config.producao && !config.testes }
  );

  ambiente.addGlobal("site", site);
  // Os slides do carrossel da homepage. No Eleventy o ficheiro é apanhado
  // automaticamente por estar em src/_data/.
  ambiente.addGlobal("carrossel", carrossel);
  ambiente.addFilter("euro", (centimos) => formatar(centimos));
  // O footer partilhado usa este filtro; existe também no eleventy.config.js.
  ambiente.addFilter("ano", () => new Date().getFullYear());
  // Preço por litro — obrigatório na UE para produtos vendidos por volume
  // (Diretiva 98/6/CE). Ver lib/precos.js para o porquê do arredondamento.
  const { precoPorLitro } = require("./lib/precos");
  ambiente.addFilter("precoLitro", (produto) => precoPorLitro(produto));
  ambiente.addFilter("telefonePt", (valor) => require("./lib/validacoes").formatarTelefone(valor));
  ambiente.addFilter("dataPt", (data) =>
    new Intl.DateTimeFormat("pt-PT", { dateStyle: "long", timeStyle: "short" }).format(new Date(data))
  );
  app.set("view engine", "njk");

  // --- Middleware base ----------------------------------------------------
  // HTTPS antes de tudo: não vale a pena gastar trabalho num pedido que vai
  // ser redirecionado.
  app.use(require("./middleware/https"));

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https://*.stripe.com"],
          scriptSrc: ["'self'", "https://js.stripe.com"],
          connectSrc: ["'self'", "https://api.stripe.com"],
          // openstreetmap.org: mapa dos contactos, carregado só depois de
          // clique. As entradas da Stripe não são necessárias ao Checkout por
          // redirecionamento (o cartão é introduzido noutra origem), mas
          // ficam para um futuro Payment Element não partir em silêncio.
          frameSrc: [
            "'self'",
            "https://www.openstreetmap.org",
            "https://js.stripe.com",
            "https://hooks.stripe.com",
          ],
          // O helmet põe form-action 'self' por omissão, o que bloquearia um
          // POST para a Stripe. O redirecionamento 303 não é afetado, mas a
          // entrada é barata.
          formAction: ["'self'", "https://checkout.stripe.com"],
        },
      },
      // Fora de produção o HSTS fixaria `localhost` como HTTPS no browser,
      // o que estraga qualquer outro projeto local servido em HTTP.
      // O `preload` é uma porta de sentido único: só submeter a
      // hstspreload.org quando o domínio e os subdomínios estiverem estáveis.
      strictTransportSecurity: config.producao
        ? { maxAge: 63072000, includeSubDomains: true, preload: true }
        : false,
    })
  );
  // Assets estáticos gerados pelo Eleventy (CSS, imagens, JS do menu).
  // Montados ANTES dos limitadores de propósito: uma única página puxa dezenas
  // de ficheiros e, contados como pedidos, esgotavam a quota ao fim de poucas
  // navegações — era isso que fazia aparecer "Too many requests" a quem só
  // andava a clicar pelo site.
  app.use(
    "/assets",
    express.static(path.join(RAIZ, "_site", "assets"), { maxAge: config.producao ? "7d" : 0 })
  );

  // Resposta ao limite: HTML para o browser, JSON para a API. Sem isto o
  // express-rate-limit devolve texto cru, que é o que o utilizador via.
  function respostaLimite(req, res) {
    const mensagem = "Demasiados pedidos em pouco tempo. Aguarde um momento e tente novamente.";
    if (req.originalUrl.startsWith("/api/")) return res.status(429).json({ erro: mensagem });
    res.status(429).render("erro.njk", { titulo: "Demasiados pedidos", mensagem });
  }

  // Travão geral, só para páginas e formulários. Nos testes é desligado — as
  // suites fazem centenas de pedidos do mesmo endereço.
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 1200,
      skip: () => config.testes,
      standardHeaders: true,
      legacyHeaders: false,
      handler: respostaLimite,
    })
  );

  // Mais apertado no que cria encomendas — mas só nos métodos que escrevem.
  // Ver o carrinho ou voltar ao checkout é navegação normal e não deve gastar
  // quota; adicionar, atualizar e finalizar é que interessa travar.
  const limiteCompra = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    skip: (req) => config.testes || req.method === "GET" || req.method === "HEAD",
    standardHeaders: true,
    legacyHeaders: false,
    handler: respostaLimite,
  });
  app.use(["/checkout", "/carrinho"], limiteCompra);

  app.use(express.urlencoded({ extended: false, limit: "64kb" }));
  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser(config.segredoCookies));
  app.use(carregarUtilizador);
  app.use(csrf);

  // Contador do carrinho no cabeçalho (lê só o cookie, sem tocar na BD).
  app.use((req, res, next) => {
    const carrinho = require("./lib/carrinho").ler(req);
    res.locals.totalArtigos = Object.values(carrinho).reduce((soma, q) => soma + q, 0);
    next();
  });

  // --- Rotas dinâmicas ----------------------------------------------------
  app.use("/", require("./rotas/loja"));
  app.use("/", require("./rotas/auth"));
  app.use("/carrinho", require("./rotas/carrinho"));
  app.use("/checkout", require("./rotas/checkout"));
  app.use("/", require("./rotas/publico"));
  app.use("/conta", require("./rotas/conta"));
  app.use("/painel", require("./rotas/painel"));
  app.use("/api", require("./rotas/api"));

  // --- Páginas estáticas do Eleventy (origem, o-lagar, …) -----------------
  app.use(express.static(path.join(RAIZ, "_site"), { extensions: ["html"] }));

  // --- 404 e erros --------------------------------------------------------
  app.use((req, res) => {
    if (req.originalUrl.startsWith("/api/")) return res.status(404).json({ erro: "Não encontrado." });
    res.status(404).render("erro.njk", {
      titulo: "Página não encontrada",
      mensagem: "A página que procura não existe ou mudou de sítio.",
    });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((erro, req, res, next) => {
    // Um erro de negócio (stock esgotado, por exemplo) traz `estadoHttp` e uma
    // mensagem escrita para o cliente ler. Uma avaria não traz nem uma coisa
    // nem outra, e nunca deve mostrar o seu texto — traria nomes de tabelas,
    // caminhos de ficheiros e, num erro de gateway, dados de pagamento.
    const esperado = Number.isInteger(erro.estadoHttp);
    const estado = esperado ? erro.estadoHttp : 500;

    // Só o essencial. Um erro da Stripe, por exemplo, traz em `raw` o corpo do
    // pedido; despejar o objeto inteiro no log seria escrever dados de
    // pagamento em disco. Nunca registar `erro` completo nem `req.body`.
    console.error(
      esperado ? "[recusado]" : "[erro]",
      req.method,
      req.originalUrl,
      "-",
      erro.type || erro.name,
      erro.code || "",
      erro.message
    );
    // O stack só em desenvolvimento, e só para erros inesperados: é a
    // diferença entre depurar em 30 segundos e adivinhar.
    if (!esperado && !config.producao && erro.stack) console.error(erro.stack);

    const mensagem = esperado
      ? erro.message
      : "Algo correu mal do nosso lado. A sua encomenda não foi perdida — tente novamente dentro de momentos ou contacte-nos.";

    if (req.originalUrl.startsWith("/api/")) return res.status(estado).json({ erro: mensagem });
    res.status(estado).render("erro.njk", {
      titulo: esperado ? "Não foi possível continuar" : "Erro inesperado",
      mensagem,
    });
  });

  return app;
}

if (require.main === module) {
  criarApp().listen(config.porta, () => {
    console.log(`Lagar Exemplo a correr em http://localhost:${config.porta}`);
  });
}

module.exports = { criarApp };
