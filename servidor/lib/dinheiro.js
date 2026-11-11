"use strict";

// Dinheiro em cêntimos. Todas as contas passam por aqui para não haver
// arredondamentos criativos espalhados pelo código.

const formatador = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
});

/** 12.5 -> 1250 */
function paraCentimos(euros) {
  return Math.round(Number(euros) * 100);
}

/** 1250 -> 12.5 */
function paraEuros(centimos) {
  return Number(centimos) / 100;
}

/** 1250 -> "12,50 €" */
function formatar(centimos) {
  return formatador.format(paraEuros(centimos));
}

module.exports = { paraCentimos, paraEuros, formatar };
