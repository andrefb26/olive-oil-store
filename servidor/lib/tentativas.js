"use strict";

// Travão a tentativas repetidas de login contra a MESMA conta.
//
// O limitador por IP em rotas/auth.js não chega: um ataque distribuído por
// muitos endereços contra uma única conta passa-lhe ao lado. Este conta as
// falhas por email.
//
// A mensagem devolvida ao utilizador nunca distingue "conta bloqueada" de
// "credenciais erradas" — se distinguisse, tornaria as contas enumeráveis.

const prisma = require("./prisma");
const config = require("./../config");

const MAXIMO_FALHAS = 10;
const JANELA_MS = 15 * 60 * 1000;
const BLOQUEIO_MS = 15 * 60 * 1000;

/** true se este email está bloqueado neste momento. */
async function estaBloqueado(email) {
  if (config.testes) return false;

  const registo = await prisma.tentativaLogin.findUnique({ where: { email } });
  return Boolean(registo?.bloqueadoAte && registo.bloqueadoAte > new Date());
}

/** Regista uma falha e bloqueia a conta se passar o limite. */
async function registarFalha(email) {
  if (config.testes) return;

  const agora = new Date();
  const registo = await prisma.tentativaLogin.findUnique({ where: { email } });

  // Falhas antigas não contam: a janela recomeça.
  const dentroDaJanela = registo && agora - registo.ultimaFalha < JANELA_MS;
  const falhas = (dentroDaJanela ? registo.falhas : 0) + 1;
  const bloqueadoAte = falhas >= MAXIMO_FALHAS ? new Date(agora.getTime() + BLOQUEIO_MS) : null;

  await prisma.tentativaLogin.upsert({
    where: { email },
    update: { falhas, ultimaFalha: agora, bloqueadoAte },
    create: { email, falhas, ultimaFalha: agora, bloqueadoAte },
  });
}

/** Limpa o contador depois de um login bem-sucedido. */
async function limpar(email) {
  if (config.testes) return;
  await prisma.tentativaLogin.deleteMany({ where: { email } });
}

module.exports = { estaBloqueado, registarFalha, limpar, MAXIMO_FALHAS };
