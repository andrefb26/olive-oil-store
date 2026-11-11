"use strict";

// Área pessoal: perfil, alteração de password e histórico de encomendas.
// Qualquer utilizador autenticado tem conta própria — inclusive admins.

const express = require("express");
const { z } = require("zod");

const prisma = require("../lib/prisma");
const { iniciarPagamento, metodosDisponiveis, pagamentoEmLinhaAtivo } = require("../lib/pagamentos");
const { urlRastreio, titulo: tituloTransportadora } = require("../lib/transportadoras");
const { nifZod, telefoneZod, normalizarCodigoPostal } = require("../lib/validacoes");
const { criarHash, verificar, COMPRIMENTO_MINIMO } = require("../lib/password");
const { revogarSessoes, iniciarSessao } = require("../lib/sessao");
const { requerAutenticacao } = require("../middleware/autenticacao");
const { validarCorpo } = require("../middleware/validacao");

const router = express.Router();

router.use(requerAutenticacao);

const esquemaPerfil = z.object({
  nome: z.string().trim().min(2, "Indique o seu nome.").max(120),
  // Opcional no perfil (obrigatório no checkout), mas guardado já em E.164
  // para que o pré-preenchimento do checkout não traga um formato que o
  // gateway de SMS recusa.
  telefone: telefoneZod.optional().or(z.literal("").transform(() => null)),
  morada: z.string().trim().max(200).optional().or(z.literal("")),
  codigoPostal: z.string().trim().max(20).optional().or(z.literal("")),
  localidade: z.string().trim().max(120).optional().or(z.literal("")),
  nif: nifZod,
  newsletter: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.boolean()])
    .optional()
    .transform((valor) => valor === "on" || valor === "true" || valor === "1" || valor === true),
});

const esquemaPassword = z.object({
  passwordAtual: z.string().min(1, "Indique a password atual."),
  passwordNova: z.string().min(COMPRIMENTO_MINIMO, `A nova password tem de ter pelo menos ${COMPRIMENTO_MINIMO} caracteres.`),
});

router.get("/", (req, res) => {
  res.render("conta/perfil.njk", {
    titulo: "A minha conta",
    robots: "noindex, nofollow",
    valores: req.utilizador,
    erros: {},
  });
});

router.post(
  "/perfil",
  validarCorpo(esquemaPerfil, (req, res, erros) =>
    res.status(422).render("conta/perfil.njk", {
      titulo: "A minha conta",
      valores: { ...req.utilizador, ...req.body },
      erros,
    })
  ),
  async (req, res, next) => {
    try {
      const atualizado = await prisma.utilizador.update({
        where: { id: req.utilizador.id },
        data: {
          nome: req.dados.nome,
          telefone: req.dados.telefone || null,
          morada: req.dados.morada || null,
          codigoPostal: normalizarCodigoPostal(req.dados.codigoPostal) || req.dados.codigoPostal || null,
          localidade: req.dados.localidade || null,
          nif: req.dados.nif,
          newsletter: req.dados.newsletter,
        },
      });
      res.render("conta/perfil.njk", {
        titulo: "A minha conta",
        valores: atualizado,
        erros: {},
        mensagem: "Perfil atualizado.",
      });
    } catch (erro) {
      next(erro);
    }
  }
);

router.post(
  "/password",
  validarCorpo(esquemaPassword, (req, res, erros) =>
    res.status(422).render("conta/perfil.njk", { titulo: "A minha conta", valores: req.utilizador, erros })
  ),
  async (req, res, next) => {
    try {
      const valida = await verificar(req.dados.passwordAtual, req.utilizador.passwordHash);
      if (!valida) {
        return res.status(422).render("conta/perfil.njk", {
          titulo: "A minha conta",
          valores: req.utilizador,
          erros: { passwordAtual: "Password atual incorreta." },
        });
      }

      await prisma.utilizador.update({
        where: { id: req.utilizador.id },
        data: { passwordHash: await criarHash(req.dados.passwordNova) },
      });

      // Derruba todas as sessões (incluindo esta) e reabre só a atual.
      await revogarSessoes(req.utilizador.id);
      await iniciarSessao(req, res, req.utilizador.id);

      res.render("conta/perfil.njk", {
        titulo: "A minha conta",
        valores: req.utilizador,
        erros: {},
        mensagem: "Password alterada. As outras sessões foram terminadas.",
      });
    } catch (erro) {
      next(erro);
    }
  }
);

// --- Encomendas do próprio ------------------------------------------------

router.get("/encomendas", async (req, res, next) => {
  try {
    const encomendas = await prisma.encomenda.findMany({
      where: { utilizadorId: req.utilizador.id },
      orderBy: { criadoEm: "desc" },
      include: { linhas: true },
    });
    res.render("conta/encomendas.njk", {
      titulo: "As minhas encomendas",
      robots: "noindex, nofollow",
      encomendas,
    });
  } catch (erro) {
    next(erro);
  }
});

router.get("/encomendas/:id", async (req, res, next) => {
  try {
    const encomenda = await prisma.encomenda.findUnique({
      where: { id: req.params.id },
      include: { linhas: true },
    });

    if (!encomenda) return next();

    // O filtro é por dono: um cliente nunca vê a encomenda de outro por id.
    if (encomenda.utilizadorId !== req.utilizador.id) {
      return res.status(403).render("erro.njk", {
        titulo: "Sem permissão",
        mensagem: "Esta encomenda não pertence à sua conta.",
      });
    }

    const pagamento = await prisma.pagamento.findFirst({
      where: { encomendaId: encomenda.id },
      orderBy: { criadoEm: "desc" },
    });

    const fatura = await prisma.fatura.findFirst({
      where: { encomendaId: encomenda.id, estado: "EMITIDA" },
      orderBy: { criadoEm: "desc" },
    });

    const emLinha = pagamentoEmLinhaAtivo();

    res.render("conta/encomenda.njk", {
      titulo: `Encomenda ${encomenda.numero}`,
      robots: "noindex, nofollow",
      encomenda,
      pagamento,
      fatura,
      rastreioUrl: urlRastreio(encomenda.transportadora, encomenda.codigoRastreio),
      nomeTransportadora: tituloTransportadora(encomenda.transportadora),
      pagamentoEmLinha: emLinha,
      // Uma encomenda com um MB WAY ou Multibanco ainda válido não deve
      // convidar a pagar outra vez: as instruções já estão na página.
      podePagar: emLinha && ["PENDENTE", "FALHADA"].includes(encomenda.estado) && !instrucoesAindaValidas(pagamento),
      metodosPagamento: metodosDisponiveis(encomenda),
      nova: req.query.nova === "1",
    });
  } catch (erro) {
    next(erro);
  }
});

// Retomar o pagamento de uma encomenda por pagar.
router.post("/encomendas/:id/pagar", async (req, res, next) => {
  try {
    const encomenda = await prisma.encomenda.findUnique({
      where: { id: req.params.id },
      include: { linhas: true },
    });
    if (!encomenda) return next();

    // A verificação de dono vem antes de tudo o resto: sem Stripe configurado,
    // um redirect precoce deixaria de distinguir "não é sua" de "nada a fazer".
    if (encomenda.utilizadorId !== req.utilizador.id) {
      return res.status(403).render("erro.njk", {
        titulo: "Sem permissão",
        mensagem: "Esta encomenda não pertence à sua conta.",
      });
    }

    if (!["PENDENTE", "FALHADA"].includes(encomenda.estado)) {
      return res.redirect(`/conta/encomendas/${encomenda.id}`);
    }

    // O método vem do formulário mas é sempre revalidado contra o que está
    // realmente configurado e disponível para esta encomenda.
    const disponiveis = metodosDisponiveis(encomenda);
    if (disponiveis.length === 0) return res.redirect(`/conta/encomendas/${encomenda.id}`);

    const pedido = String(req.body?.metodoPagamento || "");
    const metodo = disponiveis.some((m) => m.valor === pedido) ? pedido : disponiveis[0].valor;

    // Cada tentativa leva a sua própria chave de idempotência, senão a Stripe
    // devolveria sempre a primeira sessão — que pode já ter expirado.
    const tentativas = await prisma.pagamento.count({ where: { encomendaId: encomenda.id } });

    let resultado;
    try {
      resultado = await iniciarPagamento({ encomenda, metodo, tentativa: tentativas });
    } catch (erro) {
      console.error("[conta] falha a retomar pagamento:", erro.message);
      // Erro de negócio: a página da encomenda explica-o em vez de um 500.
      erro.estadoHttp = 502;
      erro.message = `Não foi possível iniciar o pagamento: ${erro.message}`;
      throw erro;
    }

    if (resultado.redirecionar) return res.redirect(303, resultado.redirecionar);

    // MB WAY e Multibanco: as instruções aparecem na própria página.
    res.redirect(`/conta/encomendas/${encomenda.id}`);
  } catch (erro) {
    next(erro);
  }
});

/**
 * O cliente já tem instruções de pagamento por usar?
 *
 * Uma referência Multibanco por expirar ou um MB WAY por confirmar continuam
 * a ser pagáveis — criar um segundo pagamento só confundiria quem tem a
 * referência antiga escrita num papel.
 */
function instrucoesAindaValidas(pagamento) {
  if (!pagamento || pagamento.estado !== "PENDENTE") return false;
  if (pagamento.fornecedor !== "IFTHENPAY") return false;
  if (!pagamento.expiraEm) return true;
  return pagamento.expiraEm.getTime() > Date.now();
}

module.exports = router;
