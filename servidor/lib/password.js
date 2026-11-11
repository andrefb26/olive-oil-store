"use strict";

// Hashing de passwords. bcrypt com custo 12 — implementação em JS puro, sem
// compilação nativa, o que mantém o `npm install` previsível.

const bcrypt = require("bcryptjs");

const CUSTO = 12;
const COMPRIMENTO_MINIMO = 10;

async function criarHash(password) {
  return bcrypt.hash(password, CUSTO);
}

async function verificar(password, hash) {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

module.exports = { criarHash, verificar, COMPRIMENTO_MINIMO };
