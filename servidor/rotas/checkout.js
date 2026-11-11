"use strict";

// Finalização da compra.
//
// ---------------------------------------------------------------------------
// REGRAS QUE MANDAM AQUI
// ---------------------------------------------------------------------------
//  1. DINHEIRO. Subtotal, portes e total são SEMPRE calculados no servidor, a
//     partir da base de dados. Nada de valores monetários vindos do
//     formulário — nem do carrinho, nem do fornecedor de pagamento.
//
//  2. SESSÃO OPCIONAL. Compra-se com ou sem conta. Sem conta, a encomenda
//     guarda o contacto e um token de acesso; o link vai por email e SMS.
//
//  3. UMA SÓ TRANSAÇÃO. Reserva de stock, número de encomenda e criação da
//     encomenda vivem ou morrem juntos. Se o stock acabar entre o carrinho e
//     o botão, não fica encomenda meia-feita nenhuma.
//
//  4. ERROS SÃO MENSAGENS. Stock esgotado, MB WAY recusado ou gateway em
//     baixo devolvem o formulário preenchido com a explicação — nunca a
//     página genérica de "erro inesperado", e nunca com o carrinho perdido.

const express = require("express");
const { z } = require("zod");

const prisma = require("../lib/prisma");
const config = require("../config");
const carrinho = require("../lib/carrinho");
const tokens = require("../lib/tokens");
const stock = require("../lib/stock");
const numeracao = require("../lib/numeracao");
const { metodosEntrega, calcularCustoEnvio, metodoValido } = require("../lib/envio");
const {
  metodosDisponiveis,
  metodosConfigurados,
  iniciarPagamento,
  pagamentoEmLinhaAtivo,
} = require("../lib/pagamentos");
const { notificar } = require("../lib/notificacoes/indice");
const { validarCorpo } = require("../middleware/validacao");
const { emailZod, telefoneZod, nifZod, sugerirDominio, normalizarCodigoPostal } = require("../lib/validacoes");

const router = express.Router();

// --- Validação --------------------------------------------------------------

const texto = (max) => z.string().trim().max(max).optional().or(z.literal(""));

// `checkbox` só chega ao corpo quando está marcada; a ausência é "não".
const aceite = z
  .union([z.literal("on"), z.literal("true"), z.literal("1"), z.boolean()])
  .optional()
  .transform((valor) => valor === "on" || valor === "true" || valor === "1" || valor === true);

const esquemaCheckout = z
  .object({
    // --- Contacto ---
    email: emailZod,
    // Repetido para apanhar gralhas. Uma confirmação de compra enviada para
    // um endereço mal escrito é um cliente que fica sem saber o que comprou.
    emailConfirmacao: emailZod,
    nome: z.string().trim().min(2, "Indique o seu nome.").max(120),
    telefone: telefoneZod,

    // --- Entrega ---
    metodoEntrega: z.enum(["LEVANTAMENTO_LOCAL", "TRANSPORTADORA"], {
      message: "Escolha um método de entrega.",
    }),
    nomeDestinatario: texto(120),
    morada: texto(200),
    codigoPostal: texto(20),
    localidade: texto(120),
    notas: texto(500),

    // --- Faturação ---
    nif: nifZod,
    faturacaoDiferente: aceite,
    faturacaoNome: texto(120),
    faturacaoMorada: texto(200),
    faturacaoCodigoPostal: texto(20),
    faturacaoLocalidade: texto(120),

    // --- Pagamento ---
    // Vazio é legítimo: sem fornecedores configurados não há nada a escolher.
    metodoPagamento: texto(30),

    // --- Consentimentos ---
    aceitaTermos: aceite,
    newsletter: aceite,
  })
  .superRefine((dados, ctx) => {
    const erro = (campo, mensagem) => ctx.addIssue({ code: "custom", path: [campo], message: mensagem });

    if (dados.email !== dados.emailConfirmacao) {
      const sugestao = sugerirDominio(dados.email);
      erro(
        "emailConfirmacao",
        sugestao
          ? `Os emails não coincidem. Queria escrever ${sugestao}?`
          : "Os emails não coincidem. Verifique se escreveu o mesmo nos dois campos."
      );
    }

    // A aceitação dos termos é a base legal do contrato de compra. Sem ela
    // não há venda — e a data fica gravada na encomenda como prova.
    if (!dados.aceitaTermos) {
      erro("aceitaTermos", "É preciso aceitar os Termos e Condições para finalizar a compra.");
    }

    // A morada só é obrigatória quando há transportadora envolvida.
    if (dados.metodoEntrega === "TRANSPORTADORA") {
      if (!dados.nomeDestinatario) erro("nomeDestinatario", "Indique o nome de quem recebe.");
      if (!dados.morada) erro("morada", "Indique a morada de entrega.");
      if (!dados.localidade) erro("localidade", "Indique a localidade.");
      if (!dados.codigoPostal) erro("codigoPostal", "Indique o código postal.");
      else if (!normalizarCodigoPostal(dados.codigoPostal)) {
        erro("codigoPostal", "Código postal inválido. Use o formato 1234-567.");
      }
    }

    // Morada de faturação própria: ou está completa, ou não existe. Uma
    // morada pela metade é recusada pelo software de faturação.
    if (dados.faturacaoDiferente) {
      if (!dados.faturacaoNome) erro("faturacaoNome", "Indique o nome para a fatura.");
      if (!dados.faturacaoMorada) erro("faturacaoMorada", "Indique a morada de faturação.");
      if (!dados.faturacaoLocalidade) erro("faturacaoLocalidade", "Indique a localidade de faturação.");
      if (!dados.faturacaoCodigoPostal) erro("faturacaoCodigoPostal", "Indique o código postal de faturação.");
      else if (!normalizarCodigoPostal(dados.faturacaoCodigoPostal)) {
        erro("faturacaoCodigoPostal", "Código postal inválido. Use o formato 1234-567.");
      }
    }
  });

// --- Vista ------------------------------------------------------------------

/** Monta tudo o que a página de checkout precisa. */
async function prepararVista(req, extra = {}) {
  const { linhas, subtotalCentimos } = await carrinho.resolver(carrinho.ler(req));
  const utilizador = req.utilizador;

  const valores = {
    email: utilizador?.email || "",
    emailConfirmacao: utilizador?.email || "",
    nome: utilizador?.nome || "",
    telefone: utilizador?.telefone || "",
    morada: utilizador?.morada || "",
    codigoPostal: utilizador?.codigoPostal || "",
    localidade: utilizador?.localidade || "",
    nomeDestinatario: utilizador?.nome || "",
    nif: utilizador?.nif || "",
    metodoEntrega: "LEVANTAMENTO_LOCAL",
    metodoPagamento: "",
    // Quem tem conta já aceitou os termos ao registar-se, mas a compra é um
    // contrato novo: a caixa arranca sempre por marcar.
    aceitaTermos: false,
    newsletter: Boolean(utilizador?.newsletter),
    ...(extra.valores || {}),
  };

  // Estimativa para o formulário, já com a zona do código postal conhecido. O
  // valor que conta é o recalculado na criação da encomenda.
  const metodos = await metodosEntrega({ linhas, morada: { codigoPostal: valores.codigoPostal } });

  return {
    titulo: "Finalizar compra",
    robots: "noindex, nofollow",
    linhas,
    subtotalCentimos,
    metodos,
    // MB WAY só aparece se o telemóvel já introduzido for português.
    metodosPagamento: metodosDisponiveis({ telefone: valores.telefone }),
    pagamentoEmLinha: pagamentoEmLinhaAtivo(),
    termosVersao: config.termosVersao,
    erros: {},
    ...extra,
    valores,
  };
}

router.get("/", async (req, res, next) => {
  try {
    const vista = await prepararVista(req);
    if (vista.linhas.length === 0) return res.redirect("/carrinho");
    res.render("loja/checkout.njk", vista);
  } catch (erro) {
    next(erro);
  }
});

// --- Criação da encomenda ---------------------------------------------------

router.post(
  "/",
  validarCorpo(esquemaCheckout, async (req, res, erros) => {
    const vista = await prepararVista(req, { erros, valores: { ...req.body } });
    res.status(422).render("loja/checkout.njk", vista);
  }),
  async (req, res, next) => {
    const dados = req.dados;

    /** Volta ao formulário com uma mensagem, sem perder o que foi escrito. */
    const recusar = async (campo, mensagem, estado = 422) => {
      const vista = await prepararVista(req, {
        erros: { [campo]: mensagem },
        valores: { ...req.body },
      });
      return res.status(estado).render("loja/checkout.njk", vista);
    };

    try {
      if (!metodoValido(dados.metodoEntrega)) {
        return recusar("metodoEntrega", "Escolha um método de entrega válido.");
      }

      const { linhas, subtotalCentimos } = await carrinho.resolver(carrinho.ler(req));
      if (linhas.length === 0) return res.redirect("/carrinho");

      // O método de pagamento é revalidado contra o que está realmente
      // configurado: o formulário pode estar aberto desde antes de uma chave
      // ser removida.
      //
      // `configurados` são os meios que a loja tem; `disponiveis` são os que
      // servem para ESTA encomenda (o MB WAY, por exemplo, exige um número
      // português). A diferença entre os dois é o que distingue "a loja não
      // aceita isso" de "isso não serve para si", que são mensagens
      // diferentes para o cliente.
      const configurados = metodosConfigurados();
      const disponiveis = metodosDisponiveis({ telefone: dados.telefone });
      let metodoPagamento = dados.metodoPagamento || null;

      if (configurados.length === 0) {
        // Sem nenhum fornecedor configurado não há nada a escolher: ignora-se
        // o que o formulário disser, em vez de tentar pagar por um meio que
        // não existe.
        metodoPagamento = null;
      } else if (!metodoPagamento) {
        return recusar("metodoPagamento", "Escolha como quer pagar.");
      } else if (!disponiveis.some((m) => m.valor === metodoPagamento)) {
        // O caso comum: escolheu MB WAY com um número não português. O método
        // é oferecido antes de o telefone ser conhecido, por isso a mensagem
        // tem de dizer o que fazer a seguir.
        const mensagem =
          metodoPagamento === "MBWAY" && configurados.includes("MBWAY")
            ? "O MB WAY exige um número de telemóvel português. Corrija o número ou escolha outro meio de pagamento."
            : "Esse meio de pagamento não está disponível para esta encomenda.";
        return recusar("metodoPagamento", mensagem);
      }

      const entregaEmCasa = dados.metodoEntrega === "TRANSPORTADORA";
      const codigoPostal = entregaEmCasa ? normalizarCodigoPostal(dados.codigoPostal) : null;

      const custoEnvioCentimos = await calcularCustoEnvio({
        metodo: dados.metodoEntrega,
        linhas,
        morada: { codigoPostal },
      });
      const totalCentimos = subtotalCentimos + custoEnvioCentimos;

      const { token: tokenAcesso, hash: tokenAcessoHash } = tokens.gerar();

      // --- A transação -----------------------------------------------------
      // Stock, número e encomenda: tudo ou nada.
      let encomenda;
      try {
        encomenda = await numeracao.criarComNumero(async (tx, numero) => {
          await stock.reservar(tx, linhas);

          return tx.encomenda.create({
            data: {
              numero,
              utilizadorId: req.utilizador?.id || null,
              estado: "PENDENTE",

              email: dados.email,
              nome: dados.nome,
              telefone: dados.telefone,

              metodoEntrega: dados.metodoEntrega,
              custoEnvioCentimos,
              subtotalCentimos,
              totalCentimos,

              nomeDestinatario: entregaEmCasa ? dados.nomeDestinatario : null,
              morada: entregaEmCasa ? dados.morada : null,
              codigoPostal,
              localidade: entregaEmCasa ? dados.localidade : null,
              pais: entregaEmCasa ? "PT" : null,
              notas: dados.notas || null,

              nif: dados.nif,
              faturacaoNome: dados.faturacaoDiferente ? dados.faturacaoNome : null,
              faturacaoMorada: dados.faturacaoDiferente ? dados.faturacaoMorada : null,
              faturacaoCodigoPostal: dados.faturacaoDiferente
                ? normalizarCodigoPostal(dados.faturacaoCodigoPostal)
                : null,
              faturacaoLocalidade: dados.faturacaoDiferente ? dados.faturacaoLocalidade : null,
              faturacaoPais: dados.faturacaoDiferente ? "PT" : null,

              aceitouTermosEm: new Date(),
              termosVersao: config.termosVersao,
              newsletter: dados.newsletter,

              tokenAcessoHash,

              linhas: {
                create: linhas.map((linha) => ({
                  produtoId: linha.produto.id,
                  nomeProduto: linha.produto.nome,
                  volume: linha.produto.volume,
                  precoUnitarioCentimos: linha.produto.precoCentimos,
                  quantidade: linha.quantidade,
                })),
              },
            },
            include: { linhas: true },
          });
        });
      } catch (erro) {
        // Stock esgotado entre ver o carrinho e carregar no botão. Não é um
        // erro do servidor — é uma mensagem que o cliente tem de conseguir
        // ler e agir sobre ela.
        if (erro instanceof stock.StockInsuficiente) {
          return recusar("geral", `${erro.message} Ajuste a quantidade no carrinho e tente de novo.`, 409);
        }
        throw erro;
      }

      // Guardar o consentimento de newsletter também no perfil de quem tem
      // conta, para que a preferência não fique só numa encomenda.
      if (req.utilizador && req.utilizador.newsletter !== dados.newsletter) {
        await prisma.utilizador.update({
          where: { id: req.utilizador.id },
          data: { newsletter: dados.newsletter },
        });
      }

      // --- Pagamento -------------------------------------------------------
      // Sem fornecedores configurados mantém-se o fluxo anterior: a encomenda
      // fica registada e o pagamento combina-se fora do site.
      if (!metodoPagamento) {
        carrinho.limpar(res);
        await notificar("ENCOMENDA_CRIADA", { encomenda, pagamento: null, tokenAcesso });
        return res.redirect(destinoConfirmacao(req, encomenda, tokenAcesso));
      }

      let resultado;
      try {
        resultado = await iniciarPagamento({ encomenda, metodo: metodoPagamento });
      } catch (erro) {
        // O gateway recusou ou está em baixo. A encomenda existe (e o stock
        // está reservado), por isso não se perde nada: marca-se como falhada,
        // devolve-se o stock e explica-se.
        console.error("[checkout] falha a iniciar pagamento:", erro.message);
        await anularEncomenda(encomenda, erro.message);
        return recusar(
          "metodoPagamento",
          `Não foi possível iniciar o pagamento: ${erro.message} Tente outro meio de pagamento.`,
          502
        );
      }

      // Com redirecionamento (Stripe), o carrinho NÃO é limpo: quem desistir
      // na página do fornecedor volta e encontra-o como o deixou.
      if (resultado.redirecionar) {
        return res.redirect(303, resultado.redirecionar);
      }

      // MB WAY e Multibanco ficam cá: as instruções são a própria página.
      carrinho.limpar(res);
      await notificar("ENCOMENDA_CRIADA", {
        encomenda,
        pagamento: resultado.pagamento,
        tokenAcesso,
      });
      return res.redirect(destinoConfirmacao(req, encomenda, tokenAcesso));
    } catch (erro) {
      next(erro);
    }
  }
);

/**
 * Para onde levar o cliente depois de a encomenda ficar registada.
 * Com conta, o histórico; sem conta, a página com o token de acesso.
 */
function destinoConfirmacao(req, encomenda, tokenAcesso) {
  return req.utilizador
    ? `/conta/encomendas/${encomenda.id}?nova=1`
    : `/encomenda/${encomenda.id}?t=${tokenAcesso}&nova=1`;
}

/** Desfaz uma encomenda cujo pagamento nunca chegou a arrancar. */
async function anularEncomenda(encomenda, motivo) {
  try {
    await prisma.$transaction(async (tx) => {
      await stock.devolver(tx, encomenda.linhas);
      await tx.encomenda.update({
        where: { id: encomenda.id },
        data: { estado: "FALHADA", notas: [encomenda.notas, `Falha ao iniciar pagamento: ${motivo}`].filter(Boolean).join("\n") },
      });
    });
  } catch (erro) {
    // Se nem isto der, o pior é ficar uma encomenda PENDENTE por limpar — o
    // que é visível no painel e recuperável. Não vale um 500 ao cliente.
    console.error("[checkout] falha ao anular encomenda:", erro.message);
  }
}

// --- Regresso do fornecedor de pagamento ------------------------------------

router.get("/sucesso", async (req, res, next) => {
  try {
    if (!config.stripeAtivo) return res.redirect("/conta/encomendas");

    const stripe = require("../lib/stripe");
    const sessaoId = String(req.query.sessao || "");
    if (!sessaoId) return res.redirect("/conta/encomendas");

    const sessao = await stripe.checkout.sessions.retrieve(sessaoId);
    const encomendaId = sessao.client_reference_id || sessao.metadata?.encomendaId;

    const encomenda = encomendaId
      ? await prisma.encomenda.findUnique({ where: { id: encomendaId } })
      : null;

    // O identificador vem do URL, que o utilizador controla. A sessão da
    // Stripe é a prova de que chegou aqui pelo pagamento — mas quando há
    // conta, confirma-se na mesma que a encomenda é dela.
    if (!encomenda) {
      return res.status(404).render("erro.njk", {
        titulo: "Encomenda não encontrada",
        mensagem: "Não encontrámos esta encomenda.",
      });
    }
    if (encomenda.utilizadorId && encomenda.utilizadorId !== req.utilizador?.id) {
      return res.status(403).render("erro.njk", {
        titulo: "Sem permissão",
        mensagem: "Esta encomenda não pertence à sua conta.",
      });
    }

    // Esta rota NUNCA marca a encomenda como paga — isso é exclusivo do
    // webhook, que é o único caminho com assinatura verificada.
    carrinho.limpar(res);

    res.render("loja/pagamento-sucesso.njk", {
      titulo: "Pagamento recebido",
      robots: "noindex, nofollow",
      encomenda,
      confirmado: encomenda.estado === "PAGA",
    });
  } catch (erro) {
    next(erro);
  }
});

router.get("/cancelado", async (req, res, next) => {
  try {
    const encomenda = await prisma.encomenda.findUnique({
      where: { id: String(req.query.encomenda || "") },
    });

    if (!encomenda) return res.redirect("/carrinho");
    if (encomenda.utilizadorId && encomenda.utilizadorId !== req.utilizador?.id) {
      return res.redirect("/carrinho");
    }

    res.render("loja/pagamento-cancelado.njk", {
      titulo: "Pagamento cancelado",
      robots: "noindex, nofollow",
      encomenda,
    });
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
