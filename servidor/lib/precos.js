"use strict";

// Preço por unidade de medida.
//
// ---------------------------------------------------------------------------
// PORQUE É OBRIGATÓRIO
// ---------------------------------------------------------------------------
// A Diretiva 98/6/CE (transposta pelo DL 138/90) obriga a indicar, ao lado do
// preço de venda, o preço por unidade de medida dos produtos vendidos por
// volume ou peso. Para o azeite, a unidade é o LITRO.
//
// É o que permite ao cliente ver que a garrafa de 750 ml sai mais barata por
// litro do que a de 250 ml — e é fiscalizável pela ASAE.
//
// ---------------------------------------------------------------------------
// O VOLUME VEM DE UM CAMPO DE TEXTO
// ---------------------------------------------------------------------------
// `Produto.volume` é uma etiqueta ("500 ml", "0,75 L") escrita no painel, não
// um número. Extrair daí o volume é frágil por natureza, por isso a função
// devolve null em vez de adivinhar: mais vale não mostrar o preço por litro do
// que mostrar um errado, que seria uma infração em vez de um cumprimento.

// Aceita "500 ml", "500ml", "0,75 l", "0.75L", "1 litro", "75 cl".
const PADRAO = /^\s*(\d+(?:[.,]\d+)?)\s*(ml|mililitros?|cl|centilitros?|l|lt|litros?)\s*$/i;

const PARA_LITROS = {
  ml: 0.001,
  mililitro: 0.001,
  mililitros: 0.001,
  cl: 0.01,
  centilitro: 0.01,
  centilitros: 0.01,
  l: 1,
  lt: 1,
  litro: 1,
  litros: 1,
};

/** "500 ml" -> 0.5. Devolve null quando o texto não é um volume reconhecível. */
function volumeEmLitros(texto) {
  const encontrado = PADRAO.exec(String(texto || ""));
  if (!encontrado) return null;

  const quantidade = Number(encontrado[1].replace(",", "."));
  const fator = PARA_LITROS[encontrado[2].toLowerCase()];
  if (!Number.isFinite(quantidade) || quantidade <= 0 || !fator) return null;

  return quantidade * fator;
}

const formatador = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Preço por litro já formatado, ex.: "42,00 €/L".
 *
 * Devolve null quando o volume não é interpretável — a vista simplesmente não
 * mostra a linha.
 */
function precoPorLitro(produto) {
  if (!produto || !Number.isFinite(produto.precoCentimos)) return null;

  const litros = volumeEmLitros(produto.volume);
  if (!litros) return null;

  // Arredondar só na apresentação. O preço por litro é informativo; o que se
  // cobra é sempre `precoCentimos`, e nada nesta função entra numa conta.
  return `${formatador.format(produto.precoCentimos / 100 / litros)}/L`;
}

module.exports = { volumeEmLitros, precoPorLitro };
