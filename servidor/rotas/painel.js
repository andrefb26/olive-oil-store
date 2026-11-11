"use strict";

// Painel de gestão.
//
//   /painel/encomendas   ADMIN + TRABALHADOR  (o trabalhador vê tudo e muda o
//                                              estado, mas não mexe em preços
//                                              nem em utilizadores)
//   tudo o resto         ADMIN

const express = require("express");
const { z } = require("zod");

const prisma = require("../lib/prisma");
const { criarHash, COMPRIMENTO_MINIMO } = require("../lib/password");
const { revogarSessoes } = require("../lib/sessao");
const { paraCentimos, paraEuros } = require("../lib/dinheiro");
const {
  CHAVE_CUSTO_TRANSPORTADORA,
  CHAVE_SUPLEMENTO_KG,
  SUPLEMENTO_KG_OMISSAO,
  ZONAS,
  chaveEnvioGratis,
  custoTransportadora,
} = require("../lib/envio");
const { PAPEIS, contarAdminsAtivos, validarAlteracaoDePapel } = require("../lib/papeis");
const { registarAuditoria } = require("../lib/auditoria");
const { VALORES: TRANSPORTADORAS, lista: listaTransportadoras, urlRastreio } = require("../lib/transportadoras");
const { notificar } = require("../lib/notificacoes/indice");
const stock = require("../lib/stock");
const stripe = require("../lib/stripe");
const { requerPapel } = require("../middleware/autenticacao");
const { validarCorpo } = require("../middleware/validacao");

const router = express.Router();

const ESTADOS = [
  "PENDENTE",
  "PAGA",
  "EM_PREPARACAO",
  "PRONTA_LEVANTAMENTO",
  "ENVIADA",
  "ENTREGUE",
  "CANCELADA",
  "FALHADA",
  "REEMBOLSADA",
];

// ---------------------------------------------------------------------------
// Encomendas — ADMIN + TRABALHADOR
// ---------------------------------------------------------------------------

const equipa = requerPapel("ADMIN", "TRABALHADOR");

router.get("/encomendas", equipa, async (req, res, next) => {
  try {
    const estado = ESTADOS.includes(req.query.estado) ? req.query.estado : null;

    const encomendas = await prisma.encomenda.findMany({
      where: estado ? { estado } : {},
      orderBy: { criadoEm: "desc" },
      include: { utilizador: { select: { nome: true, email: true } } },
    });

    res.render("painel/encomendas.njk", {
      titulo: "Encomendas",
      robots: "noindex, nofollow",
      encomendas,
      estados: ESTADOS,
      estadoAtivo: estado,
    });
  } catch (erro) {
    next(erro);
  }
});

router.get("/encomendas/:id", equipa, async (req, res, next) => {
  try {
    const encomenda = await prisma.encomenda.findUnique({
      where: { id: req.params.id },
      include: { linhas: true, utilizador: true },
    });
    if (!encomenda) return next();

    // O trabalhador vê o estado do pagamento mas não o gere.
    const pagamento = await prisma.pagamento.findFirst({
      where: { encomendaId: encomenda.id },
      orderBy: { criadoEm: "desc" },
    });

    const fatura = await prisma.fatura.findFirst({
      where: { encomendaId: encomenda.id },
      orderBy: { criadoEm: "desc" },
    });

    // O que já foi enviado ao cliente. É isto que permite responder a "ele diz
    // que não recebeu o email do rastreio" sem adivinhar.
    const notificacoes = await prisma.notificacao.findMany({
      where: { encomendaId: encomenda.id },
      orderBy: { criadoEm: "desc" },
    });

    res.render("painel/encomenda.njk", {
      titulo: `Encomenda ${encomenda.numero}`,
      robots: "noindex, nofollow",
      encomenda,
      estados: ESTADOS,
      pagamento,
      fatura,
      notificacoes,
      transportadoras: listaTransportadoras(),
      rastreioUrl: urlRastreio(encomenda.transportadora, encomenda.codigoRastreio),
      podeReembolsar:
        req.utilizador.papel === "ADMIN" &&
        Boolean(stripe) &&
        pagamento &&
        pagamento.stripePaymentIntentId &&
        pagamento.reembolsadoCentimos < pagamento.montanteCentimos,
    });
  } catch (erro) {
    next(erro);
  }
});

router.post(
  "/encomendas/:id/estado",
  equipa,
  validarCorpo(z.object({ estado: z.enum(ESTADOS) })),
  async (req, res, next) => {
    try {
      const antes = await prisma.encomenda.findUnique({
        where: { id: req.params.id },
        include: { linhas: true },
      });
      if (!antes) return next();

      // ENVIADA exige transportadora e código de rastreio. Sem eles, o email
      // e o SMS de expedição sairiam sem a única informação que interessa —
      // por isso o formulário de expedição é o caminho certo, e este recusa.
      if (req.dados.estado === "ENVIADA" && !antes.codigoRastreio) {
        return res.status(422).render("erro.njk", {
          titulo: "Falta o código de rastreio",
          mensagem:
            "Para marcar como enviada, use o formulário de expedição e indique a transportadora e o código de rastreio.",
        });
      }

      const encomenda = await prisma.encomenda.update({
        where: { id: req.params.id },
        data: {
          estado: req.dados.estado,
          entregueEm: req.dados.estado === "ENTREGUE" ? new Date() : antes.entregueEm,
        },
        include: { linhas: true },
      });

      // Cancelar devolve o stock ao catálogo — senão uma encomenda cancelada
      // continuaria a bloquear artigos que ninguém vai levar.
      if (["CANCELADA", "FALHADA"].includes(req.dados.estado) && !["CANCELADA", "FALHADA"].includes(antes.estado)) {
        await prisma.$transaction(async (tx) => stock.devolver(tx, antes.linhas));
      }

      await registarAuditoria(req, "ENCOMENDA_ESTADO", antes.id, {
        numero: antes.numero,
        de: antes.estado,
        para: req.dados.estado,
      });

      // Só o levantamento avisa daqui; a expedição tem o seu próprio caminho.
      if (req.dados.estado === "PRONTA_LEVANTAMENTO" && antes.estado !== "PRONTA_LEVANTAMENTO") {
        await notificar("PRONTA_LEVANTAMENTO", { encomenda });
      }

      res.redirect(`/painel/encomendas/${req.params.id}`);
    } catch (erro) {
      next(erro);
    }
  }
);

/**
 * Expedir: registar transportadora e código de rastreio, passar a ENVIADA e
 * avisar o cliente por email e SMS com o link de seguimento.
 *
 * Tudo num passo só, de propósito: separar "pôr o código" de "marcar como
 * enviada" garantia que mais cedo ou mais tarde saía uma sem a outra.
 */
router.post(
  "/encomendas/:id/expedir",
  equipa,
  validarCorpo(
    z.object({
      transportadora: z.enum(TRANSPORTADORAS, { message: "Escolha a transportadora." }),
      // Sem espaços: um código copiado do site da transportadora vem quase
      // sempre com eles, e depois não encontra nada no seguimento.
      codigoRastreio: z
        .string()
        .trim()
        .min(3, "Indique o código de rastreio.")
        .max(60)
        .transform((valor) => valor.replace(/\s+/g, "")),
    })
  ),
  async (req, res, next) => {
    try {
      const antes = await prisma.encomenda.findUnique({ where: { id: req.params.id } });
      if (!antes) return next();

      const encomenda = await prisma.encomenda.update({
        where: { id: req.params.id },
        data: {
          transportadora: req.dados.transportadora,
          codigoRastreio: req.dados.codigoRastreio,
          estado: "ENVIADA",
          expedidaEm: antes.expedidaEm || new Date(),
        },
        include: { linhas: true },
      });

      await registarAuditoria(req, "ENCOMENDA_EXPEDIDA", encomenda.id, {
        numero: encomenda.numero,
        transportadora: req.dados.transportadora,
        codigoRastreio: req.dados.codigoRastreio,
      });

      // Nunca lança: uma falha de SMS não pode desfazer a expedição.
      await notificar("ENCOMENDA_EXPEDIDA", { encomenda });

      res.redirect(`/painel/encomendas/${req.params.id}`);
    } catch (erro) {
      next(erro);
    }
  }
);

// ---------------------------------------------------------------------------
// Daqui para baixo: só ADMIN
// ---------------------------------------------------------------------------

const admin = requerPapel("ADMIN");

// Reembolso, total ou parcial. O estado final não é escrito aqui: quem o
// escreve é o webhook charge.refunded, para haver uma só fonte de verdade.
router.post(
  "/encomendas/:id/reembolsar",
  admin,
  validarCorpo(
    z.object({ montante: z.coerce.number().min(0, "O montante não pode ser negativo.").max(100000).optional() })
  ),
  async (req, res, next) => {
    try {
      if (!stripe) {
        return res.status(422).render("erro.njk", {
          titulo: "Pagamentos não configurados",
          mensagem: "Não há integração de pagamentos ativa para reembolsar.",
        });
      }

      const pagamento = await prisma.pagamento.findFirst({
        where: { encomendaId: req.params.id, estado: "PAGO" },
        orderBy: { criadoEm: "desc" },
      });
      if (!pagamento?.stripePaymentIntentId) {
        return res.status(422).render("erro.njk", {
          titulo: "Nada a reembolsar",
          mensagem: "Esta encomenda não tem um pagamento concluído.",
        });
      }

      const porReembolsar = pagamento.montanteCentimos - pagamento.reembolsadoCentimos;
      const pedido = req.dados.montante ? paraCentimos(req.dados.montante) : porReembolsar;
      const montante = Math.min(Math.max(pedido, 1), porReembolsar);

      await stripe.refunds.create(
        { payment_intent: pagamento.stripePaymentIntentId, amount: montante },
        { idempotencyKey: `reembolso-${pagamento.id}-${pagamento.reembolsadoCentimos}` }
      );

      await registarAuditoria(req, "PAGAMENTO_REEMBOLSO", req.params.id, {
        pagamentoId: pagamento.id,
        montante,
      });

      res.redirect(`/painel/encomendas/${req.params.id}`);
    } catch (erro) {
      next(erro);
    }
  }
);

router.get("/", requerPapel("ADMIN", "TRABALHADOR"), async (req, res, next) => {
  try {
    // O trabalhador não tem painel geral — vai direto às encomendas.
    if (req.utilizador.papel === "TRABALHADOR") return res.redirect("/painel/encomendas");

    const [totalEncomendas, totalClientes, porEstado, receita] = await Promise.all([
      prisma.encomenda.count(),
      prisma.utilizador.count({ where: { papel: "CLIENTE", ativo: true } }),
      prisma.encomenda.groupBy({ by: ["estado"], _count: { _all: true } }),
      prisma.encomenda.aggregate({
        _sum: { totalCentimos: true },
        where: { estado: { notIn: ["CANCELADA"] } },
      }),
    ]);

    res.render("painel/inicio.njk", {
      titulo: "Painel",
      robots: "noindex, nofollow",
      totalEncomendas,
      totalClientes,
      porEstado,
      receitaCentimos: receita._sum.totalCentimos || 0,
    });
  } catch (erro) {
    next(erro);
  }
});

// --- Utilizadores ----------------------------------------------------------

const esquemaUtilizador = z.object({
  nome: z.string().trim().min(2, "Indique o nome.").max(120),
  email: z.string().trim().toLowerCase().email("Email inválido."),
  papel: z.enum(PAPEIS),
  telefone: z.string().trim().max(40).optional().or(z.literal("")),
  password: z.string().min(COMPRIMENTO_MINIMO, `A password tem de ter pelo menos ${COMPRIMENTO_MINIMO} caracteres.`),
});

const esquemaEdicao = esquemaUtilizador
  .extend({
    // Na edição a password é opcional: vazio significa "manter".
    password: z
      .string()
      .min(COMPRIMENTO_MINIMO, `A password tem de ter pelo menos ${COMPRIMENTO_MINIMO} caracteres.`)
      .optional()
      .or(z.literal("")),
    // Select com "1"/"0" em vez de checkbox: uma checkbox por marcar não é
    // enviada e não se distinguiria de "não mexer".
    ativo: z.enum(["0", "1"]).optional(),
  });

router.get("/utilizadores", admin, async (req, res, next) => {
  try {
    const utilizadores = await prisma.utilizador.findMany({
      orderBy: [{ papel: "asc" }, { nome: "asc" }],
      include: { _count: { select: { encomendas: true } } },
    });
    // Serve só para desativar o botão de despromoção do último admin. A
    // defesa a sério está nas rotas — um botão desativado não protege nada.
    const adminsAtivos = await contarAdminsAtivos();

    res.render("painel/utilizadores.njk", {
      titulo: "Utilizadores",
      robots: "noindex, nofollow",
      utilizadores,
      papeis: PAPEIS,
      adminsAtivos,
    });
  } catch (erro) {
    next(erro);
  }
});

router.get("/utilizadores/novo", admin, (req, res) => {
  res.render("painel/utilizador-form.njk", {
    titulo: "Novo utilizador",
    robots: "noindex, nofollow",
    papeis: PAPEIS,
    valores: { papel: "CLIENTE", ativo: true },
    erros: {},
    novo: true,
  });
});

router.post(
  "/utilizadores",
  admin,
  validarCorpo(esquemaUtilizador, (req, res, erros) =>
    res.status(422).render("painel/utilizador-form.njk", {
      titulo: "Novo utilizador",
      papeis: PAPEIS,
      valores: req.body,
      erros,
      novo: true,
    })
  ),
  async (req, res, next) => {
    try {
      const existente = await prisma.utilizador.findUnique({ where: { email: req.dados.email } });
      if (existente) {
        return res.status(422).render("painel/utilizador-form.njk", {
          titulo: "Novo utilizador",
          papeis: PAPEIS,
          valores: req.body,
          erros: { email: "Já existe uma conta com este email." },
          novo: true,
        });
      }

      await prisma.utilizador.create({
        data: {
          nome: req.dados.nome,
          email: req.dados.email,
          papel: req.dados.papel,
          telefone: req.dados.telefone || null,
          passwordHash: await criarHash(req.dados.password),
        },
      });
      res.redirect("/painel/utilizadores");
    } catch (erro) {
      next(erro);
    }
  }
);

router.get("/utilizadores/:id", admin, async (req, res, next) => {
  try {
    const utilizador = await prisma.utilizador.findUnique({ where: { id: req.params.id } });
    if (!utilizador) return next();
    res.render("painel/utilizador-form.njk", {
      titulo: "Editar utilizador",
      robots: "noindex, nofollow",
      papeis: PAPEIS,
      valores: utilizador,
      erros: {},
      novo: false,
    });
  } catch (erro) {
    next(erro);
  }
});

router.post(
  "/utilizadores/:id",
  admin,
  validarCorpo(esquemaEdicao, (req, res, erros) =>
    res.status(422).render("painel/utilizador-form.njk", {
      titulo: "Editar utilizador",
      papeis: PAPEIS,
      valores: { id: req.params.id, ...req.body },
      erros,
      novo: false,
    })
  ),
  async (req, res, next) => {
    try {
      const alvo = await prisma.utilizador.findUnique({ where: { id: req.params.id } });
      if (!alvo) return next();

      const ativo = req.dados.ativo === undefined ? alvo.ativo : req.dados.ativo === "1";

      const erroPapel = await validarAlteracaoDePapel({
        alvo,
        novoPapel: req.dados.papel,
        novoAtivo: ativo,
        autorId: req.utilizador.id,
      });
      if (erroPapel) {
        return res.status(422).render("painel/utilizador-form.njk", {
          titulo: "Editar utilizador",
          papeis: PAPEIS,
          valores: { ...alvo, ...req.body },
          erros: { papel: erroPapel },
          novo: false,
        });
      }

      const emailEmUso = await prisma.utilizador.findFirst({
        where: { email: req.dados.email, id: { not: alvo.id } },
      });
      if (emailEmUso) {
        return res.status(422).render("painel/utilizador-form.njk", {
          titulo: "Editar utilizador",
          papeis: PAPEIS,
          valores: { ...alvo, ...req.body },
          erros: { email: "Já existe outra conta com este email." },
          novo: false,
        });
      }

      const dados = {
        nome: req.dados.nome,
        email: req.dados.email,
        papel: req.dados.papel,
        telefone: req.dados.telefone || null,
        ativo,
      };
      if (req.dados.password) dados.passwordHash = await criarHash(req.dados.password);

      await prisma.utilizador.update({ where: { id: alvo.id }, data: dados });

      // Mudar papel, desativar ou trocar a password invalida as sessões abertas.
      if (dados.passwordHash || !ativo || alvo.papel !== dados.papel) {
        await revogarSessoes(alvo.id);
      }

      await registarAuditoria(req, "UTILIZADOR_EDITADO", alvo.id, {
        email: dados.email,
        papel: alvo.papel === dados.papel ? undefined : { de: alvo.papel, para: dados.papel },
        ativo: alvo.ativo === ativo ? undefined : ativo,
        passwordAlterada: Boolean(dados.passwordHash) || undefined,
      });

      res.redirect("/painel/utilizadores");
    } catch (erro) {
      next(erro);
    }
  }
);

// Promoção/despromoção num clique, a partir da lista de utilizadores. É um
// atalho para o que o formulário de edição já faz — as mesmas regras valem.
router.post(
  "/utilizadores/:id/papel",
  admin,
  validarCorpo(z.object({ papel: z.enum(PAPEIS) })),
  async (req, res, next) => {
    try {
      const alvo = await prisma.utilizador.findUnique({ where: { id: req.params.id } });
      if (!alvo) return next();

      const erroPapel = await validarAlteracaoDePapel({
        alvo,
        novoPapel: req.dados.papel,
        novoAtivo: alvo.ativo,
        autorId: req.utilizador.id,
      });
      if (erroPapel) {
        return res.status(422).render("erro.njk", {
          titulo: "Operação não permitida",
          mensagem: erroPapel,
        });
      }

      if (alvo.papel !== req.dados.papel) {
        await prisma.utilizador.update({ where: { id: alvo.id }, data: { papel: req.dados.papel } });
        // As sessões abertas foram autorizadas com o papel antigo.
        await revogarSessoes(alvo.id);
        await registarAuditoria(req, "UTILIZADOR_PAPEL", alvo.id, {
          email: alvo.email,
          de: alvo.papel,
          para: req.dados.papel,
        });
      }

      res.redirect("/painel/utilizadores");
    } catch (erro) {
      next(erro);
    }
  }
);

router.post("/utilizadores/:id/apagar", admin, async (req, res, next) => {
  try {
    const alvo = await prisma.utilizador.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { encomendas: true } } },
    });
    if (!alvo) return next();

    // Apagar ou desativar tira um admin de circulação tal como despromovê-lo,
    // por isso passa pelo mesmo guarda.
    const erroPapel = await validarAlteracaoDePapel({
      alvo,
      novoPapel: alvo.papel,
      novoAtivo: false,
      autorId: req.utilizador.id,
    });
    if (erroPapel) {
      return res.status(422).render("erro.njk", {
        titulo: "Operação não permitida",
        mensagem: alvo.id === req.utilizador.id ? "Não pode apagar a sua própria conta." : erroPapel,
      });
    }

    if (alvo._count.encomendas > 0) {
      // Apagar destruiria o histórico de encomendas: desativa-se em vez disso.
      await prisma.utilizador.update({ where: { id: alvo.id }, data: { ativo: false } });
    } else {
      await prisma.utilizador.delete({ where: { id: alvo.id } });
    }

    await revogarSessoes(alvo.id);
    res.redirect("/painel/utilizadores");
  } catch (erro) {
    next(erro);
  }
});

// --- Produtos e preços -----------------------------------------------------

const esquemaProduto = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/, "Use apenas minúsculas, números e hífens."),
  nome: z.string().trim().min(2, "Indique o nome.").max(120),
  volume: z.string().trim().min(1, "Indique o volume.").max(40),
  resumo: z.string().trim().max(300).optional().or(z.literal("")),
  descricao: z.string().trim().max(2000).optional().or(z.literal("")),
  preco: z.coerce.number().min(0, "O preço não pode ser negativo.").max(10000),
  pesoGramas: z.coerce.number().int().min(1, "Indique o peso em gramas.").max(50000),
  imagem: z.string().trim().min(1, "Indique o caminho da imagem.").max(300),
  alt: z.string().trim().max(200).optional().or(z.literal("")),
  destaque: z.coerce.boolean().optional(),
  disponivel: z.coerce.boolean().optional(),
  // Desligado por omissão: com a gestão desligada é `disponivel` que manda,
  // exactamente como antes de existir stock.
  gerirStock: z.coerce.boolean().optional(),
  stock: z.coerce.number().int().min(0, "O stock não pode ser negativo.").max(1000000).optional(),
});

router.get("/produtos", admin, async (req, res, next) => {
  try {
    const produtos = await prisma.produto.findMany({ orderBy: { precoCentimos: "asc" } });
    res.render("painel/produtos.njk", { titulo: "Produtos", robots: "noindex, nofollow", produtos });
  } catch (erro) {
    next(erro);
  }
});

router.get("/produtos/novo", admin, (req, res) => {
  res.render("painel/produto-form.njk", {
    titulo: "Novo produto",
    robots: "noindex, nofollow",
    valores: { disponivel: true, imagem: "/assets/img/produto-500ml.svg" },
    erros: {},
    novo: true,
  });
});

router.post(
  "/produtos",
  admin,
  validarCorpo(esquemaProduto, (req, res, erros) =>
    res.status(422).render("painel/produto-form.njk", {
      titulo: "Novo produto",
      valores: req.body,
      erros,
      novo: true,
    })
  ),
  async (req, res, next) => {
    try {
      await prisma.produto.create({ data: dadosProduto(req.dados) });
      res.redirect("/painel/produtos");
    } catch (erro) {
      next(erro);
    }
  }
);

router.get("/produtos/:id", admin, async (req, res, next) => {
  try {
    const produto = await prisma.produto.findUnique({ where: { id: req.params.id } });
    if (!produto) return next();
    res.render("painel/produto-form.njk", {
      titulo: "Editar produto",
      robots: "noindex, nofollow",
      valores: { ...produto, preco: paraEuros(produto.precoCentimos) },
      erros: {},
      novo: false,
    });
  } catch (erro) {
    next(erro);
  }
});

router.post(
  "/produtos/:id",
  admin,
  validarCorpo(esquemaProduto, (req, res, erros) =>
    res.status(422).render("painel/produto-form.njk", {
      titulo: "Editar produto",
      valores: { id: req.params.id, ...req.body },
      erros,
      novo: false,
    })
  ),
  async (req, res, next) => {
    try {
      await prisma.produto.update({ where: { id: req.params.id }, data: dadosProduto(req.dados) });
      res.redirect("/painel/produtos");
    } catch (erro) {
      next(erro);
    }
  }
);

router.post("/produtos/:id/apagar", admin, async (req, res, next) => {
  try {
    const produto = await prisma.produto.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { linhas: true } } },
    });
    if (!produto) return next();

    if (produto._count.linhas > 0) {
      // Já foi comprado: retira-se da loja mas mantém-se para o histórico.
      await prisma.produto.update({ where: { id: produto.id }, data: { disponivel: false, destaque: false } });
    } else {
      await prisma.produto.delete({ where: { id: produto.id } });
    }
    res.redirect("/painel/produtos");
  } catch (erro) {
    next(erro);
  }
});

function dadosProduto(dados) {
  return {
    slug: dados.slug,
    nome: dados.nome,
    volume: dados.volume,
    resumo: dados.resumo || "",
    descricao: dados.descricao || "",
    precoCentimos: paraCentimos(dados.preco),
    pesoGramas: dados.pesoGramas,
    imagem: dados.imagem,
    alt: dados.alt || null,
    destaque: Boolean(dados.destaque),
    disponivel: Boolean(dados.disponivel),
    gerirStock: Boolean(dados.gerirStock),
    stock: dados.stock ?? 0,
  };
}

// --- Definições (portes) ---------------------------------------------------

const ZONAS_VALIDAS = Object.keys(ZONAS);

/** Estado completo da página de definições, lido da base de dados. */
async function estadoDefinicoes() {
  const [tarifas, suplemento, custoRecurso, gratis] = await Promise.all([
    prisma.tarifaEnvio.findMany({ orderBy: [{ zona: "asc" }, { pesoMaximoGramas: "asc" }] }),
    prisma.configuracao.findUnique({ where: { chave: CHAVE_SUPLEMENTO_KG } }),
    custoTransportadora(),
    Promise.all(
      ZONAS_VALIDAS.map(async (zona) => {
        const linha = await prisma.configuracao.findUnique({ where: { chave: chaveEnvioGratis(zona) } });
        // A chave já vem no formato do campo do formulário: o Nunjucks não
        // sabe construir nomes de propriedade dinamicamente.
        return [`gratis${zona}`, paraEuros(Number(linha?.valor) || 0)];
      })
    ),
  ]);

  return {
    zonas: ZONAS_VALIDAS.map((zona) => ({ ...ZONAS[zona] })),
    tarifas: tarifas.map((t) => ({ ...t, custo: paraEuros(t.custoCentimos) })),
    custoEnvio: paraEuros(custoRecurso),
    suplementoKg: paraEuros(Number(suplemento?.valor) || SUPLEMENTO_KG_OMISSAO),
    envioGratis: Object.fromEntries(gratis),
  };
}

async function renderDefinicoes(res, extra = {}) {
  res.render("painel/definicoes.njk", {
    titulo: "Definições",
    robots: "noindex, nofollow",
    erros: {},
    // Valores do formulário de novo escalão (vazio, ou o que falhou validação).
    valores: {},
    ...(await estadoDefinicoes()),
    ...extra,
  });
}

router.get("/definicoes", admin, async (req, res, next) => {
  try {
    await renderDefinicoes(res);
  } catch (erro) {
    next(erro);
  }
});

// Custo de recurso (usado só quando não há escalões), suplemento por quilo e
// limiares de envio grátis.
const esquemaDefinicoes = z.object({
  custoEnvio: z.coerce.number().min(0, "O custo não pode ser negativo.").max(1000),
  suplementoKg: z.coerce.number().min(0, "O suplemento não pode ser negativo.").max(1000),
  gratisCONTINENTE: z.coerce.number().min(0).max(100000).optional(),
  gratisMADEIRA: z.coerce.number().min(0).max(100000).optional(),
  gratisACORES: z.coerce.number().min(0).max(100000).optional(),
});

async function guardarConfiguracao(chave, valor, descricao) {
  await prisma.configuracao.upsert({
    where: { chave },
    update: { valor: String(valor) },
    create: { chave, valor: String(valor), descricao },
  });
}

router.post(
  "/definicoes",
  admin,
  validarCorpo(esquemaDefinicoes, async (req, res, erros) => {
    res.status(422);
    await renderDefinicoes(res, { erros });
  }),
  async (req, res, next) => {
    try {
      await guardarConfiguracao(
        CHAVE_CUSTO_TRANSPORTADORA,
        paraCentimos(req.dados.custoEnvio),
        "Custo de envio de recurso, usado quando não há escalões definidos."
      );
      await guardarConfiguracao(
        CHAVE_SUPLEMENTO_KG,
        paraCentimos(req.dados.suplementoKg),
        "Suplemento por quilo acima do escalão mais alto, em cêntimos."
      );
      for (const zona of ZONAS_VALIDAS) {
        await guardarConfiguracao(
          chaveEnvioGratis(zona),
          paraCentimos(req.dados[`gratis${zona}`] || 0),
          `Compra mínima para envio grátis (${zona}), em cêntimos. 0 = desligado.`
        );
      }

      await registarAuditoria(req, "DEFINICOES_ENVIO", null, { ...req.dados });
      await renderDefinicoes(res, { mensagem: "Definições guardadas. Só afeta encomendas novas." });
    } catch (erro) {
      next(erro);
    }
  }
);

// --- Definições: escalões de portes ----------------------------------------

const esquemaTarifa = z.object({
  zona: z.enum(["CONTINENTE", "MADEIRA", "ACORES"]),
  pesoMaximoGramas: z.coerce.number().int().min(1, "Indique o peso máximo.").max(100000),
  custo: z.coerce.number().min(0, "O custo não pode ser negativo.").max(1000),
});

router.post(
  "/definicoes/tarifas",
  admin,
  validarCorpo(esquemaTarifa, async (req, res, erros) => {
    res.status(422);
    await renderDefinicoes(res, { erros });
  }),
  async (req, res, next) => {
    try {
      const { zona, pesoMaximoGramas } = req.dados;
      const custoCentimos = paraCentimos(req.dados.custo);

      // Um escalão é identificado por zona + peso: repetir o mesmo par é
      // uma correção do valor, não uma linha nova.
      await prisma.tarifaEnvio.upsert({
        where: { zona_pesoMaximoGramas: { zona, pesoMaximoGramas } },
        update: { custoCentimos, ativo: true },
        create: { zona, pesoMaximoGramas, custoCentimos },
      });

      await registarAuditoria(req, "TARIFA_ENVIO_GUARDADA", null, { zona, pesoMaximoGramas, custoCentimos });
      res.redirect("/painel/definicoes");
    } catch (erro) {
      next(erro);
    }
  }
);

router.post("/definicoes/tarifas/:id/apagar", admin, async (req, res, next) => {
  try {
    const tarifa = await prisma.tarifaEnvio.findUnique({ where: { id: req.params.id } });
    if (!tarifa) return next();

    await prisma.tarifaEnvio.delete({ where: { id: tarifa.id } });
    await registarAuditoria(req, "TARIFA_ENVIO_APAGADA", tarifa.id, {
      zona: tarifa.zona,
      pesoMaximoGramas: tarifa.pesoMaximoGramas,
    });
    res.redirect("/painel/definicoes");
  } catch (erro) {
    next(erro);
  }
});

// --- Auditoria -------------------------------------------------------------

router.get("/auditoria", admin, async (req, res, next) => {
  try {
    const registos = await prisma.registoAuditoria.findMany({
      orderBy: { criadoEm: "desc" },
      take: 200,
    });
    res.render("painel/auditoria.njk", {
      titulo: "Auditoria",
      robots: "noindex, nofollow",
      registos,
    });
  } catch (erro) {
    next(erro);
  }
});

// --- Relatórios ------------------------------------------------------------

router.get("/relatorios", admin, async (req, res, next) => {
  try {
    const [porEstado, porMetodo, encomendas] = await Promise.all([
      prisma.encomenda.groupBy({ by: ["estado"], _count: { _all: true }, _sum: { totalCentimos: true } }),
      prisma.encomenda.groupBy({
        by: ["metodoEntrega"],
        _count: { _all: true },
        _sum: { totalCentimos: true, custoEnvioCentimos: true },
      }),
      prisma.encomenda.findMany({
        orderBy: { criadoEm: "desc" },
        take: 200,
        select: { criadoEm: true, totalCentimos: true, estado: true },
      }),
    ]);

    // Vendas dos últimos meses, agregadas em memória (a escala aqui é pequena).
    const porMes = new Map();
    for (const encomenda of encomendas) {
      if (encomenda.estado === "CANCELADA") continue;
      const chave = encomenda.criadoEm.toISOString().slice(0, 7);
      porMes.set(chave, (porMes.get(chave) || 0) + encomenda.totalCentimos);
    }

    res.render("painel/relatorios.njk", {
      titulo: "Relatórios",
      robots: "noindex, nofollow",
      porEstado,
      porMetodo,
      porMes: [...porMes.entries()].sort((a, b) => b[0].localeCompare(a[0])),
    });
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
