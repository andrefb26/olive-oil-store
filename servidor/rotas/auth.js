"use strict";

// Registo, início e fim de sessão, e recuperação de password.

const express = require("express");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");

const prisma = require("../lib/prisma");
const config = require("../config");
const { criarHash, verificar, COMPRIMENTO_MINIMO } = require("../lib/password");
const { iniciarSessao, terminarSessao, revogarSessoes, hashToken, gerarToken } = require("../lib/sessao");
const { enviarEmail } = require("../lib/email");
const tentativas = require("../lib/tentativas");
const tokens = require("../lib/tokens");
const { telefoneZod, nifZod } = require("../lib/validacoes");
const { apenasVisitantes } = require("../middleware/autenticacao");
const { validarCorpo } = require("../middleware/validacao");

const router = express.Router();

// Travão a tentativas repetidas de login / recuperação vindas do mesmo IP.
// Nos testes é desligado: as suites fazem dezenas de logins a partir do mesmo
// endereço e o objetivo aí é testar permissões, não o limitador.
const limiteTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => config.testes,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Demasiadas tentativas. Tente novamente dentro de alguns minutos.",
});

const email = z.string().trim().toLowerCase().email("Email inválido.");
const password = z.string().min(COMPRIMENTO_MINIMO, `A password tem de ter pelo menos ${COMPRIMENTO_MINIMO} caracteres.`);

// Nota: o papel NUNCA vem do formulário. Quem se regista é sempre CLIENTE.
const esquemaRegisto = z.object({
  nome: z.string().trim().min(2, "Indique o seu nome.").max(120),
  email,
  password,
  // Opcional no registo (o checkout é que o exige), mas já normalizado para
  // E.164 — assim o pré-preenchimento do checkout traz um formato que os
  // gateways de SMS aceitam.
  telefone: telefoneZod.optional().or(z.literal("").transform(() => null)),
  nif: nifZod,
  newsletter: z
    .union([z.literal("on"), z.literal("true"), z.literal("1"), z.boolean()])
    .optional()
    .transform((valor) => valor === "on" || valor === "true" || valor === "1" || valor === true),
  // Preenchidos quando o registo vem do convite na página de uma encomenda
  // feita sem conta (ver rotas/publico.js).
  encomenda: z.string().trim().max(40).optional().or(z.literal("")),
  t: z.string().trim().max(200).optional().or(z.literal("")),
});

const esquemaLogin = z.object({
  email,
  password: z.string().min(1, "Indique a password."),
  destino: z.string().optional(),
});

/** Só aceita destinos internos — evita open redirect via ?destino=. */
function destinoSeguro(valor) {
  if (typeof valor !== "string") return null;
  if (!valor.startsWith("/") || valor.startsWith("//")) return null;
  return valor;
}

// --- Registo ---------------------------------------------------------------

router.get("/registar", apenasVisitantes, (req, res) => {
  // Vindo do convite na página de uma encomenda sem conta: o email chega
  // pré-preenchido e o par (encomenda, token) viaja em campos escondidos,
  // para que a conta criada fique logo ligada a essa encomenda.
  res.render("auth/registar.njk", {
    titulo: "Criar conta",
    valores: {
      email: String(req.query.email || ""),
      encomenda: String(req.query.encomenda || ""),
      t: String(req.query.t || ""),
    },
    erros: {},
  });
});

router.post(
  "/registar",
  apenasVisitantes,
  limiteTentativas,
  validarCorpo(esquemaRegisto, (req, res, erros) =>
    res.status(422).render("auth/registar.njk", { titulo: "Criar conta", valores: req.body, erros })
  ),
  async (req, res, next) => {
    try {
      const { nome, email: mail, password: pw, telefone } = req.dados;

      const existente = await prisma.utilizador.findUnique({ where: { email: mail } });
      if (existente) {
        return res.status(422).render("auth/registar.njk", {
          titulo: "Criar conta",
          valores: req.body,
          erros: { email: "Já existe uma conta com este email." },
        });
      }

      const utilizador = await prisma.utilizador.create({
        data: {
          nome,
          email: mail,
          passwordHash: await criarHash(pw),
          telefone: telefone || null,
          nif: req.dados.nif,
          newsletter: req.dados.newsletter,
          papel: "CLIENTE",
        },
      });

      const reclamadas = await reclamarEncomendas(utilizador, req.dados);

      await iniciarSessao(req, res, utilizador.id);
      res.redirect(reclamadas > 0 ? "/conta/encomendas?reclamadas=" + reclamadas : "/conta");
    } catch (erro) {
      next(erro);
    }
  }
);

// --- Login / logout --------------------------------------------------------

router.get("/entrar", apenasVisitantes, (req, res) => {
  res.render("auth/entrar.njk", {
    titulo: "Entrar",
    valores: {},
    erros: {},
    destino: destinoSeguro(req.query.destino) || "",
  });
});

router.post("/entrar", limiteTentativas, validarCorpo(esquemaLogin, (req, res, erros) =>
  res.status(422).render("auth/entrar.njk", { titulo: "Entrar", valores: req.body, erros, destino: "" })
), async (req, res, next) => {
  try {
    const { email: mail, password: pw } = req.dados;

    function recusar() {
      // Mensagem igual em todos os casos — email desconhecido, password
      // errada ou conta bloqueada. Distinguir tornaria as contas enumeráveis.
      return res.status(401).render("auth/entrar.njk", {
        titulo: "Entrar",
        valores: { email: req.body.email },
        erros: { geral: "Email ou password incorretos." },
        destino: destinoSeguro(req.body.destino) || "",
      });
    }

    if (await tentativas.estaBloqueado(mail)) return recusar();

    const utilizador = await prisma.utilizador.findUnique({ where: { email: mail } });
    const credenciaisValidas = utilizador && utilizador.ativo && (await verificar(pw, utilizador.passwordHash));
    if (!credenciaisValidas) {
      await tentativas.registarFalha(mail);
      return recusar();
    }

    await tentativas.limpar(mail);

    // Fixação de sessão: a sessão anónima anterior é destruída antes de se
    // criar a autenticada.
    await terminarSessao(req, res);
    await iniciarSessao(req, res, utilizador.id);

    const destino = destinoSeguro(req.dados.destino);
    if (destino) return res.redirect(destino);
    if (utilizador.papel === "ADMIN") return res.redirect("/painel");
    if (utilizador.papel === "TRABALHADOR") return res.redirect("/painel/encomendas");
    res.redirect("/conta");
  } catch (erro) {
    next(erro);
  }
});

router.post("/sair", async (req, res, next) => {
  try {
    await terminarSessao(req, res);
    res.redirect("/");
  } catch (erro) {
    next(erro);
  }
});

// --- Recuperação de password ----------------------------------------------

router.get("/recuperar-password", apenasVisitantes, (req, res) => {
  res.render("auth/recuperar.njk", { titulo: "Recuperar password", enviado: false, erros: {} });
});

router.post(
  "/recuperar-password",
  apenasVisitantes,
  limiteTentativas,
  validarCorpo(z.object({ email }), (req, res, erros) =>
    res.status(422).render("auth/recuperar.njk", { titulo: "Recuperar password", enviado: false, erros })
  ),
  async (req, res, next) => {
    try {
      const utilizador = await prisma.utilizador.findUnique({ where: { email: req.dados.email } });

      if (utilizador && utilizador.ativo) {
        // Um pedido novo invalida os anteriores.
        await prisma.tokenRecuperacao.deleteMany({ where: { utilizadorId: utilizador.id, usadoEm: null } });

        const token = gerarToken();
        await prisma.tokenRecuperacao.create({
          data: {
            tokenHash: hashToken(token),
            utilizadorId: utilizador.id,
            expiraEm: new Date(Date.now() + config.recuperacaoValidadeMs),
          },
        });

        await enviarEmail({
          para: utilizador.email,
          assunto: "Recuperação de password · Lagar Exemplo",
          texto:
            `Olá ${utilizador.nome},\n\n` +
            `Para definir uma nova password, abra o link abaixo (válido durante 1 hora):\n\n` +
            `${config.urlApp}/redefinir-password/${token}\n\n` +
            `Se não foi você que pediu, ignore este email.`,
        });
      }

      // Resposta igual exista ou não a conta.
      res.render("auth/recuperar.njk", { titulo: "Recuperar password", enviado: true, erros: {} });
    } catch (erro) {
      next(erro);
    }
  }
);

router.get("/redefinir-password/:token", apenasVisitantes, async (req, res, next) => {
  try {
    const registo = await tokenValido(req.params.token);
    if (!registo) {
      return res.status(400).render("auth/redefinir.njk", { titulo: "Nova password", valido: false, erros: {} });
    }
    res.render("auth/redefinir.njk", { titulo: "Nova password", valido: true, token: req.params.token, erros: {} });
  } catch (erro) {
    next(erro);
  }
});

router.post(
  "/redefinir-password/:token",
  apenasVisitantes,
  limiteTentativas,
  validarCorpo(z.object({ password }), (req, res, erros) =>
    res.status(422).render("auth/redefinir.njk", {
      titulo: "Nova password",
      valido: true,
      token: req.params.token,
      erros,
    })
  ),
  async (req, res, next) => {
    try {
      const registo = await tokenValido(req.params.token);
      if (!registo) {
        return res.status(400).render("auth/redefinir.njk", { titulo: "Nova password", valido: false, erros: {} });
      }

      await prisma.$transaction([
        prisma.utilizador.update({
          where: { id: registo.utilizadorId },
          data: { passwordHash: await criarHash(req.dados.password) },
        }),
        prisma.tokenRecuperacao.update({ where: { id: registo.id }, data: { usadoEm: new Date() } }),
      ]);

      // Mudar a password derruba todas as sessões abertas.
      await revogarSessoes(registo.utilizadorId);

      res.render("auth/entrar.njk", {
        titulo: "Entrar",
        valores: {},
        erros: {},
        destino: "",
        mensagem: "Password alterada. Já pode iniciar sessão.",
      });
    } catch (erro) {
      next(erro);
    }
  }
);

async function tokenValido(token) {
  if (!token) return null;
  const registo = await prisma.tokenRecuperacao.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!registo || registo.usadoEm || registo.expiraEm < new Date()) return null;
  return registo;
}

/**
 * Liga a uma conta acabada de criar as encomendas feitas sem conta.
 *
 * ---------------------------------------------------------------------------
 * PORQUE É QUE NÃO BASTA O EMAIL
 * ---------------------------------------------------------------------------
 * Reclamar tudo o que tenha o mesmo email seria dar a quem se registasse com
 * o endereço de outra pessoa o histórico de compras dessa pessoa — moradas,
 * telefone e NIF incluídos. O email não está verificado no momento do registo.
 *
 * Por isso só se reclama a encomenda cujo TOKEN o utilizador apresenta: é o
 * mesmo token que lhe foi enviado por email e SMS, o que prova que tem acesso
 * à caixa de correio. As restantes encomendas com o mesmo email ficam onde
 * estão, e são reclamadas quando ele abrir o link de cada uma.
 *
 * Devolve quantas encomendas foram ligadas.
 */
async function reclamarEncomendas(utilizador, dados) {
  if (!dados.encomenda || !dados.t) return 0;

  try {
    const encomenda = await prisma.encomenda.findUnique({ where: { id: dados.encomenda } });

    // Já tem dono, ou o token não confere: não se toca em nada.
    if (!encomenda || encomenda.utilizadorId) return 0;
    if (!tokens.confere(dados.t, encomenda.tokenAcessoHash)) return 0;

    // O email da encomenda tem de ser o da conta. Sem isto, um token
    // partilhado permitiria colar a encomenda a uma conta alheia.
    if (encomenda.email !== utilizador.email) return 0;

    await prisma.encomenda.update({
      where: { id: encomenda.id },
      data: { utilizadorId: utilizador.id },
    });
    return 1;
  } catch (erro) {
    // A conta já foi criada e a sessão vai abrir: falhar a ligação é um
    // contratempo, não um motivo para o registo inteiro falhar.
    console.error("[auth] falha ao reclamar encomenda:", erro.message);
    return 0;
  }
}

module.exports = router;
