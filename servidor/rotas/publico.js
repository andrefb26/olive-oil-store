"use strict";

// Acesso a uma encomenda e à sua fatura SEM sessão iniciada.
//
// ---------------------------------------------------------------------------
// PORQUE É QUE ISTO EXISTE
// ---------------------------------------------------------------------------
// Quem compra sem conta não tem onde ver a encomenda. O link enviado por email
// e SMS traz um token; é ele que substitui a sessão.
//
// ---------------------------------------------------------------------------
// REGRAS DE ACESSO
// ---------------------------------------------------------------------------
// Concede-se acesso quando UMA destas for verdade:
//   • o token do URL confere com o hash guardado (comparação em tempo
//     constante, em lib/tokens.js);
//   • há sessão iniciada e a encomenda é dessa conta;
//   • há sessão iniciada com papel ADMIN ou TRABALHADOR.
//
// O id da encomenda sozinho NUNCA chega. É um cuid — não é adivinhável — mas
// aparece em links, históricos de browser e registos de servidor, e isso não
// o torna um segredo.

const express = require("express");
const fs = require("fs/promises");
const path = require("path");

const prisma = require("../lib/prisma");
const config = require("../config");
const tokens = require("../lib/tokens");
const { urlRastreio, titulo: tituloTransportadora } = require("../lib/transportadoras");

const router = express.Router();

const EQUIPA = new Set(["ADMIN", "TRABALHADOR"]);

/** Quem está a pedir pode ver esta encomenda? */
function podeVer(req, encomenda) {
  const token = String(req.query.t || "");
  if (token && tokens.confere(token, encomenda.tokenAcessoHash)) return true;

  const utilizador = req.utilizador;
  if (!utilizador) return false;
  if (EQUIPA.has(utilizador.papel)) return true;
  return Boolean(encomenda.utilizadorId && encomenda.utilizadorId === utilizador.id);
}

/**
 * Resposta única para "não existe" e "não tem acesso".
 *
 * Distinguir os dois casos diria a quem anda a tentar ids se acertou no de
 * uma encomenda real.
 */
function naoEncontrada(res) {
  return res.status(404).render("erro.njk", {
    titulo: "Encomenda não encontrada",
    mensagem: "Este link não é válido ou já expirou. Verifique o email que lhe enviámos.",
  });
}

router.get("/encomenda/:id", async (req, res, next) => {
  try {
    const encomenda = await prisma.encomenda.findUnique({
      where: { id: req.params.id },
      include: {
        linhas: true,
        faturas: { where: { estado: "EMITIDA" }, orderBy: { criadoEm: "desc" } },
        pagamentos: { orderBy: { criadoEm: "desc" } },
      },
    });

    if (!encomenda || !podeVer(req, encomenda)) return naoEncontrada(res);

    // O pagamento mais recente é o que ainda pode estar à espera de dinheiro
    // — é dele que saem as instruções de MB WAY/Multibanco na página.
    const pagamento = encomenda.pagamentos[0] || null;

    res.render("loja/encomenda-publica.njk", {
      titulo: `Encomenda ${encomenda.numero}`,
      robots: "noindex, nofollow",
      encomenda,
      pagamento,
      pendente: pagamento && pagamento.estado === "PENDENTE",
      fatura: encomenda.faturas[0] || null,
      rastreioUrl: urlRastreio(encomenda.transportadora, encomenda.codigoRastreio),
      nomeTransportadora: tituloTransportadora(encomenda.transportadora),
      // O token tem de acompanhar todos os links da página, senão o cliente
      // sem conta perde o acesso ao primeiro clique.
      token: String(req.query.t || ""),
      nova: req.query.nova === "1",
      // Só quem não tem conta vê o convite para criar uma.
      podeCriarConta: !encomenda.utilizadorId,
    });
  } catch (erro) {
    next(erro);
  }
});

// --- Fatura -----------------------------------------------------------------

router.get("/faturas/:id", async (req, res, next) => {
  try {
    const fatura = await prisma.fatura.findUnique({
      where: { id: req.params.id },
      include: { encomenda: true },
    });

    if (!fatura || fatura.estado !== "EMITIDA") return naoEncontrada(res);

    // O token da fatura serve; o da encomenda também, para que o link da
    // página da encomenda funcione sem um segundo segredo.
    const token = String(req.query.t || "");
    const autorizado =
      tokens.confere(token, fatura.tokenAcessoHash) || podeVer(req, fatura.encomenda);
    if (!autorizado) return naoEncontrada(res);

    // Faturado pelo fornecedor certificado: o PDF vive lá.
    if (fatura.urlExterna) return res.redirect(fatura.urlExterna);

    if (!fatura.ficheiro) return naoEncontrada(res);

    // O nome do ficheiro é gerado a partir do id da encomenda (um cuid), mas
    // basename() garante que nem um registo adulterado à mão consegue sair
    // do diretório das faturas.
    const caminho = path.join(config.faturacao.diretorio, path.basename(fatura.ficheiro));

    let pdf;
    try {
      pdf = await fs.readFile(caminho);
    } catch {
      return naoEncontrada(res);
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="fatura-${fatura.encomenda.numero}.pdf"`
    );
    // Nunca em cache partilhada: é um documento pessoal servido por token.
    res.setHeader("Cache-Control", "private, no-store");
    res.send(pdf);
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
