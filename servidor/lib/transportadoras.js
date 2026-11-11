"use strict";

// Transportadoras e os seus links de rastreio.
//
// ---------------------------------------------------------------------------
// PONTO DE EXTENSÃO
// ---------------------------------------------------------------------------
// Hoje o código de rastreio é introduzido à mão no painel. Para automatizar
// com uma API (Sendcloud, CTT Expresso, DPD), o que muda é apenas quem
// preenche `transportadora` e `codigoRastreio` na encomenda — o email, o SMS e
// a página do cliente continuam a ler os mesmos dois campos.
//
// Um adaptador de recolha viveria em lib/expedicao/<nome>.js e devolveria
// { transportadora, codigoRastreio, etiquetaUrl }. Nada mais no sistema
// precisa de saber que a etiqueta deixou de ser manual.
// ---------------------------------------------------------------------------

// `rastreio` é uma função em vez de um template com {} porque nem todas as
// transportadoras põem o código no mesmo sítio do URL, e algumas exigem o
// código postal do destinatário além do próprio código.
const TRANSPORTADORAS = {
  CTT: {
    valor: "CTT",
    titulo: "CTT",
    rastreio: (codigo) => `https://appserver.ctt.pt/CustomerArea/PublicArea_Detail?ObjectCodeInput=${encodeURIComponent(codigo)}&SearchInput=${encodeURIComponent(codigo)}`,
  },
  CTT_EXPRESSO: {
    valor: "CTT_EXPRESSO",
    titulo: "CTT Expresso",
    rastreio: (codigo) => `https://www.cttexpresso.pt/fenixapp/scripts/pt/detalhe_objecto.php?objecto=${encodeURIComponent(codigo)}`,
  },
  DPD: {
    valor: "DPD",
    titulo: "DPD",
    rastreio: (codigo) => `https://tracking.dpd.de/status/pt_PT/parcel/${encodeURIComponent(codigo)}`,
  },
  GLS: {
    valor: "GLS",
    titulo: "GLS",
    rastreio: (codigo) => `https://gls-group.com/PT/pt/localizador-de-envios?match=${encodeURIComponent(codigo)}`,
  },
  NACEX: {
    valor: "NACEX",
    titulo: "Nacex",
    rastreio: (codigo) => `https://www.nacex.pt/seguimientoDetalle.do?codigoAlbaran=${encodeURIComponent(codigo)}`,
  },
  DHL: {
    valor: "DHL",
    titulo: "DHL",
    rastreio: (codigo) => `https://www.dhl.com/pt-pt/home/tracking.html?tracking-id=${encodeURIComponent(codigo)}`,
  },
  // Sem link: a encomenda foi entregue por meios próprios ou por uma
  // transportadora sem seguimento em linha. O código continua a ser mostrado.
  OUTRA: {
    valor: "OUTRA",
    titulo: "Outra transportadora",
    rastreio: () => null,
  },
};

const VALORES = Object.keys(TRANSPORTADORAS);

function valida(valor) {
  return Object.prototype.hasOwnProperty.call(TRANSPORTADORAS, valor);
}

function titulo(valor) {
  return TRANSPORTADORAS[valor]?.titulo || valor || "Transportadora";
}

/**
 * URL de rastreio, ou null quando não há transportadora, não há código, ou a
 * transportadora não tem seguimento público.
 */
function urlRastreio(transportadora, codigoRastreio) {
  const codigo = String(codigoRastreio || "").trim();
  if (!codigo || !valida(transportadora)) return null;
  return TRANSPORTADORAS[transportadora].rastreio(codigo);
}

/** Lista para desenhar o <select> do painel. */
function lista() {
  return VALORES.map((valor) => ({ valor, titulo: TRANSPORTADORAS[valor].titulo }));
}

module.exports = { TRANSPORTADORAS, VALORES, valida, titulo, urlRastreio, lista };
