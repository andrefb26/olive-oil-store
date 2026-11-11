"use strict";

// Sessões por token opaco guardado em cookie httpOnly.
//
// O token em claro nunca toca na base de dados: guardamos apenas o SHA-256.
// Quem conseguir ler a tabela Sessao não consegue personificar ninguém.

const crypto = require("crypto");
const prisma = require("./prisma");
const config = require("../config");

function gerarToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function opcoesCookie(maxAge) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: config.producao,
    signed: true,
    path: "/",
    maxAge,
  };
}

/** Cria a sessão na BD e escreve o cookie na resposta. */
async function iniciarSessao(req, res, utilizadorId) {
  const token = gerarToken();
  const expiraEm = new Date(Date.now() + config.cookieSessao.duracaoMs);

  await prisma.sessao.create({
    data: {
      tokenHash: hashToken(token),
      utilizadorId,
      expiraEm,
      userAgent: (req.get("user-agent") || "").slice(0, 255) || null,
      ip: req.ip || null,
    },
  });

  res.cookie(config.cookieSessao.nome, token, opcoesCookie(config.cookieSessao.duracaoMs));
  return token;
}

/**
 * Devolve o utilizador da sessão, ou null. Renova a validade (sessão
 * deslizante) e limpa cookies órfãos ou expirados pelo caminho.
 */
async function lerSessao(req, res) {
  const token = req.signedCookies?.[config.cookieSessao.nome];
  if (!token) return null;

  const sessao = await prisma.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { utilizador: true },
  });

  if (!sessao) {
    limparCookie(res);
    return null;
  }

  if (sessao.expiraEm < new Date() || !sessao.utilizador.ativo) {
    await prisma.sessao.delete({ where: { id: sessao.id } }).catch(() => {});
    limparCookie(res);
    return null;
  }

  // Renovação deslizante: só escreve na BD quando já passou um dia, para não
  // fazer um UPDATE por cada pedido.
  const novaExpiracao = new Date(Date.now() + config.cookieSessao.duracaoMs);
  if (novaExpiracao.getTime() - sessao.expiraEm.getTime() > 24 * 60 * 60 * 1000) {
    await prisma.sessao.update({ where: { id: sessao.id }, data: { expiraEm: novaExpiracao } });
    res.cookie(config.cookieSessao.nome, token, opcoesCookie(config.cookieSessao.duracaoMs));
  }

  return sessao.utilizador;
}

/** Termina a sessão atual. */
async function terminarSessao(req, res) {
  const token = req.signedCookies?.[config.cookieSessao.nome];
  if (token) {
    await prisma.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  limparCookie(res);
}

/** Revoga todas as sessões de um utilizador (mudança de password, bloqueio). */
async function revogarSessoes(utilizadorId) {
  await prisma.sessao.deleteMany({ where: { utilizadorId } });
}

function limparCookie(res) {
  res.clearCookie(config.cookieSessao.nome, { path: "/" });
}

module.exports = { iniciarSessao, lerSessao, terminarSessao, revogarSessoes, hashToken, gerarToken };
