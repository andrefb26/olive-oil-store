"use strict";

// Autenticação e controlo de acessos por papel (RBAC).
//
// Só existem três papéis: ADMIN, TRABALHADOR e CLIENTE. As permissões são
// decididas aqui, no servidor — o que a navegação mostra ou esconde é apenas
// cosmética por cima destas regras.

const { lerSessao } = require("../lib/sessao");

/** Corre em todos os pedidos: põe o utilizador em req.utilizador e nas vistas. */
async function carregarUtilizador(req, res, next) {
  try {
    const utilizador = await lerSessao(req, res);
    req.utilizador = utilizador;
    // Disponível em todas as vistas Nunjucks (header, menus, saudações).
    res.locals.utilizador = utilizador
      ? { id: utilizador.id, nome: utilizador.nome, email: utilizador.email, papel: utilizador.papel }
      : null;
    next();
  } catch (erro) {
    next(erro);
  }
}

/* Atenção: dentro de um router montado, req.path é relativo ao mount
   ("/encomendas" e não "/api/encomendas"). Só req.originalUrl tem o caminho
   completo — daí ser este o usado em toda a deteção de pedidos à API. */
function pedidoDeApi(req) {
  return req.originalUrl.startsWith("/api/") || req.get("accept") === "application/json";
}

function recusar(req, res, estado, mensagem) {
  if (pedidoDeApi(req)) {
    return res.status(estado).json({ erro: mensagem });
  }
  if (estado === 401) {
    const destino = encodeURIComponent(req.originalUrl);
    return res.redirect(`/entrar?destino=${destino}`);
  }
  return res.status(403).render("erro.njk", {
    titulo: "Sem permissão",
    mensagem: "A sua conta não tem permissão para aceder a esta página.",
  });
}

/** Exige sessão iniciada. */
function requerAutenticacao(req, res, next) {
  if (!req.utilizador) return recusar(req, res, 401, "É preciso iniciar sessão.");
  next();
}

/** Exige sessão iniciada com um dos papéis indicados. */
function requerPapel(...papeis) {
  return function (req, res, next) {
    if (!req.utilizador) return recusar(req, res, 401, "É preciso iniciar sessão.");
    if (!papeis.includes(req.utilizador.papel)) {
      return recusar(req, res, 403, "Sem permissão para esta operação.");
    }
    next();
  };
}

/**
 * Deixa passar o dono do recurso ou quem tiver um dos papéis indicados.
 * `obterDonoId` recebe o req e devolve (ou promete) o id do dono.
 */
function requerDonoOuPapel(obterDonoId, ...papeis) {
  return async function (req, res, next) {
    if (!req.utilizador) return recusar(req, res, 401, "É preciso iniciar sessão.");
    try {
      if (papeis.includes(req.utilizador.papel)) return next();
      const donoId = await obterDonoId(req);
      if (donoId && donoId === req.utilizador.id) return next();
      return recusar(req, res, 403, "Sem permissão para esta operação.");
    } catch (erro) {
      next(erro);
    }
  };
}

/** Impede que quem já tem sessão volte ao login/registo. */
function apenasVisitantes(req, res, next) {
  if (req.utilizador) return res.redirect("/conta");
  next();
}

module.exports = {
  carregarUtilizador,
  requerAutenticacao,
  requerPapel,
  requerDonoOuPapel,
  apenasVisitantes,
};
