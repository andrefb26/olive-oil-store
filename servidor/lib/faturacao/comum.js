"use strict";

// Pedaços partilhados pelos adaptadores de faturação, isolados aqui para não
// criar um ciclo entre faturacao/local.js e lib/envio.js.

const TITULOS_ENTREGA = {
  LEVANTAMENTO_LOCAL: "Levantamento no local",
  TRANSPORTADORA: "Entrega por transportadora",
};

function titulo(metodoEntrega) {
  return TITULOS_ENTREGA[metodoEntrega] || "Entrega";
}

module.exports = { titulo, TITULOS_ENTREGA };
