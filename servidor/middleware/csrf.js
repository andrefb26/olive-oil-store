"use strict";

// Proteção CSRF por double-submit: um token aleatório vive num cookie e tem de
// vir repetido no corpo de cada pedido que altera estado.

const crypto = require("crypto");
const config = require("../config");

// O nome varia com o ambiente (prefixo __Host- em produção). Ver config.js.
const NOME_COOKIE = config.nomeCookieCsrf;

function csrf(req, res, next) {
  let token = req.signedCookies?.[NOME_COOKIE];

  if (!token) {
    token = crypto.randomBytes(32).toString("base64url");
    // httpOnly: nada lê este cookie por JavaScript — o token chega aos
    // formulários por res.locals.csrfToken. O double-submit continua válido
    // porque quem compara cookie e corpo é o servidor.
    res.cookie(NOME_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.producao,
      signed: true,
      path: "/",
    });
  }

  // Disponível nas vistas para o campo escondido dos formulários.
  res.locals.csrfToken = token;

  const metodosSeguros = ["GET", "HEAD", "OPTIONS"];
  if (metodosSeguros.includes(req.method)) return next();

  const enviado = req.body?._csrf || req.get("x-csrf-token");
  if (!enviado || !seguroIguais(String(enviado), String(token))) {
    return responderErro(req, res);
  }

  next();
}

function responderErro(req, res) {
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(403).json({ erro: "Pedido inválido (CSRF)." });
  }
  return res.status(403).render("erro.njk", {
    titulo: "Pedido inválido",
    mensagem: "O formulário expirou. Volte atrás e tente novamente.",
  });
}

function seguroIguais(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = csrf;
