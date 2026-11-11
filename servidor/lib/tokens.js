"use strict";

// Tokens de acesso a recursos sem sessão iniciada: a encomenda de um cliente
// que comprou sem conta e o PDF de uma fatura enviado por SMS.
//
// Três regras, iguais às das sessões (ver lib/sessao.js):
//
//  1. O valor em claro só existe no link. A base de dados guarda o SHA-256 —
//     quem conseguir ler a tabela não consegue forjar um link.
//  2. 32 bytes de aleatoriedade criptográfica. Um id de encomenda é
//     enumerável; isto não é.
//  3. A comparação é sempre por hash, com timingSafeEqual, para não deixar o
//     tempo de resposta revelar quantos caracteres estão certos.

const crypto = require("crypto");

const BYTES = 32;

/** Gera um par { token, hash }. O token vai no link, o hash para a BD. */
function gerar() {
  const token = crypto.randomBytes(BYTES).toString("base64url");
  return { token, hash: hashear(token) };
}

function hashear(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

/** Comparação em tempo constante entre um token em claro e um hash guardado. */
function confere(token, hashGuardado) {
  if (!token || !hashGuardado) return false;
  const a = Buffer.from(hashear(token), "hex");
  const b = Buffer.from(String(hashGuardado), "hex");
  // timingSafeEqual rebenta com buffers de tamanhos diferentes — e o tamanho
  // não é segredo nenhum, é sempre o de um SHA-256.
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = { gerar, hashear, confere, BYTES };
