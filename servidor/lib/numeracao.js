"use strict";

// Numeração legível das encomendas: 2026-0007.
//
// ---------------------------------------------------------------------------
// PORQUE É QUE ISTO NÃO É UM count()
// ---------------------------------------------------------------------------
// Um count() não é uma reserva: dois checkouts em paralelo leem a mesma
// contagem e escrevem o mesmo número, e o @unique só rebenta DEPOIS de o
// cliente ter pago. O contador em SequenciaEncomenda é incrementado
// atomicamente pela própria base de dados.
//
// ---------------------------------------------------------------------------
// PORQUE É QUE ISTO TEM DE SE AUTO-CORRIGIR
// ---------------------------------------------------------------------------
// O contador foi introduzido depois de já existirem encomendas. Numa base de
// dados que atravessou essa migração com dados, a sequência arranca a zero
// enquanto já existe uma 2026-0001 — e todas as compras passam a falhar com
// P2002, para sempre: o rollback da transação desfaz também o incremento, por
// isso o contador nunca chega a passar à frente do que já lá está.
//
// A migração de backfill resolve o histórico; `sincronizar()` resolve tudo o
// resto — restauros parciais, importações, uma linha apagada à mão. É barato
// e transforma uma paragem total da loja num arranque silencioso.
// ---------------------------------------------------------------------------

const prisma = require("./prisma");

/** Quantas vezes tentar quando o número saiu ocupado. */
const TENTATIVAS_MAXIMAS = 5;

function chaveDoAno(ano) {
  return `encomenda-${ano}`;
}

function formatar(ano, valor) {
  return `${ano}-${String(valor).padStart(4, "0")}`;
}

/**
 * Maior sequencial já usado num ano, lido das próprias encomendas.
 *
 * O `startsWith` aproveita o índice do @unique; a conversão para número é
 * feita aqui em vez de em SQL para não depender do dialeto (SQLite hoje,
 * PostgreSQL amanhã).
 */
async function maiorSequencialExistente(ano, cliente = prisma) {
  const encomendas = await cliente.encomenda.findMany({
    where: { numero: { startsWith: `${ano}-` } },
    select: { numero: true },
  });

  return encomendas.reduce((maximo, { numero }) => {
    const sequencial = Number(numero.slice(String(ano).length + 1));
    return Number.isInteger(sequencial) && sequencial > maximo ? sequencial : maximo;
  }, 0);
}

/**
 * Garante que o contador do ano está à frente do que já existe.
 *
 * Corre FORA de qualquer transação de checkout, de propósito: se corresse lá
 * dentro, o rollback do P2002 desfazia-a e o problema repetia-se na tentativa
 * seguinte. Devolve o valor a que o contador ficou.
 */
async function sincronizar(ano = new Date().getFullYear()) {
  const chave = chaveDoAno(ano);
  const maiorUsado = await maiorSequencialExistente(ano);
  const atual = await prisma.sequenciaEncomenda.findUnique({ where: { chave } });

  if (atual && atual.valor >= maiorUsado) return atual.valor;

  await prisma.sequenciaEncomenda.upsert({
    where: { chave },
    update: { valor: maiorUsado },
    create: { chave, valor: maiorUsado },
  });
  return maiorUsado;
}

/**
 * Reserva o próximo número do ano. Recebe o cliente da transação para que a
 * reserva viva e morra com a encomenda.
 */
async function reservar(tx, ano = new Date().getFullYear()) {
  const sequencia = await tx.sequenciaEncomenda.upsert({
    where: { chave: chaveDoAno(ano) },
    update: { valor: { increment: 1 } },
    create: { chave: chaveDoAno(ano), valor: 1 },
  });
  return formatar(ano, sequencia.valor);
}

/** Um P2002 no campo `numero` — e não noutro campo qualquer. */
function eColisaoDeNumero(erro) {
  if (erro?.code !== "P2002") return false;
  const alvo = erro.meta?.target;
  const campos = Array.isArray(alvo) ? alvo : [alvo];
  return campos.includes("numero") || campos.includes("Encomenda_numero_key");
}

/**
 * Corre `criar(tx, numero)` dentro de uma transação, repetindo com um número
 * novo se o escolhido já estiver ocupado.
 *
 * Cada tentativa é uma transação NOVA: o rollback do P2002 desfaz o
 * incremento do contador, por isso repetir dentro da mesma transação daria
 * exatamente o mesmo número outra vez, em ciclo.
 */
async function criarComNumero(criar, { ano = new Date().getFullYear() } = {}) {
  let ultimoErro = null;

  for (let tentativa = 0; tentativa < TENTATIVAS_MAXIMAS; tentativa += 1) {
    try {
      return await prisma.$transaction(async (tx) => criar(tx, await reservar(tx, ano)));
    } catch (erro) {
      if (!eColisaoDeNumero(erro)) throw erro;
      ultimoErro = erro;
      // O contador está atrasado em relação às encomendas. Pô-lo à frente
      // antes de repetir — fora da transação que acabou de reverter.
      await sincronizar(ano);
    }
  }

  throw ultimoErro;
}

module.exports = {
  TENTATIVAS_MAXIMAS,
  chaveDoAno,
  formatar,
  maiorSequencialExistente,
  sincronizar,
  reservar,
  eColisaoDeNumero,
  criarComNumero,
};
