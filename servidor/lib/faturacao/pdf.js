"use strict";

// Gerador de PDF mínimo, para o documento de Fatura/Recibo.
//
// Porquê escrever isto em vez de instalar uma biblioteca: o documento é texto
// numa página A4, com duas fontes standard. Uma biblioteca de PDF traria
// dezenas de milhares de linhas, um ciclo de atualizações de segurança e
// suporte a coisas que este projeto nunca vai usar. O que está aqui gera um
// PDF 1.4 válido em ~150 linhas e não tem superfície de ataque nenhuma.
//
// Limitações assumidas: só as 14 fontes standard do PDF (sem embedding), só
// texto e linhas, e codificação WinAnsi — que cobre todos os acentos do
// português. Se um dia forem precisos logótipos ou tabelas complexas, a
// escolha certa é passar a usar o fornecedor certificado, não crescer isto.

// A4 em pontos PostScript (72 por polegada).
const LARGURA = 595.28;
const ALTURA = 841.89;

const FONTES = { normal: "F1", negrito: "F2" };

// WinAnsi (CP1252) é igual a Latin-1 excepto no intervalo 0x80–0x9F, onde põe
// símbolos tipográficos. Sem este mapa, o "€" de cada total sai como "¬" e os
// travessões desaparecem — foi exactamente o que aconteceu na primeira versão.
const WINANSI_ESPECIAIS = new Map(Object.entries({
  "\u20AC": 0x80, "\u201A": 0x82, "\u0192": 0x83, "\u201E": 0x84, "\u2026": 0x85,
  "\u2020": 0x86, "\u2021": 0x87, "\u02C6": 0x88, "\u2030": 0x89, "\u0160": 0x8a,
  "\u2039": 0x8b, "\u0152": 0x8c, "\u017D": 0x8e, "\u2018": 0x91, "\u2019": 0x92,
  "\u201C": 0x93, "\u201D": 0x94, "\u2022": 0x95, "\u2013": 0x96, "\u2014": 0x97,
  "\u02DC": 0x98, "\u2122": 0x99, "\u0161": 0x9a, "\u203A": 0x9b, "\u0153": 0x9c,
  "\u017E": 0x9e, "\u0178": 0x9f,
}));

/** Um caracter -> o seu byte WinAnsi, ou "?" quando não é representável. */
function byteWinAnsi(caracter) {
  const especial = WINANSI_ESPECIAIS.get(caracter);
  if (especial !== undefined) return especial;

  const ponto = caracter.codePointAt(0);
  // 0x00–0xFF coincide com Latin-1, tirando o buraco 0x80–0x9F já tratado.
  if (ponto <= 0xff) return ponto;

  // Um caracter fora do WinAnsi (um emoji, um nome em grego) não pode ser
  // desenhado com uma fonte standard. "?" é feio, mas é melhor do que um PDF
  // que o leitor recusa abrir.
  return 0x3f;
}

/**
 * Escapa um texto para um literal de string PDF, codificado em WinAnsi.
 *
 * Sem o escape, um nome com "(" ou "\" corrompe o ficheiro inteiro — e um
 * nome de cliente é exactamente o sítio onde esses caracteres aparecem.
 */
function literal(texto) {
  let saida = "";
  // Iterar a string (e não os bytes) para que um par substituto conte como um
  // caracter só.
  for (const caracter of String(texto ?? "")) {
    const byte = byteWinAnsi(caracter);
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) saida += `\\${String.fromCharCode(byte)}`;
    else if (byte < 32 || byte > 126) saida += `\\${byte.toString(8).padStart(3, "0")}`;
    else saida += String.fromCharCode(byte);
  }
  return saida;
}

/** Comprimento em bytes de um texto já codificado em WinAnsi. */
function comprimentoWinAnsi(texto) {
  return Array.from(String(texto ?? "")).length;
}

/** Acumula operadores de conteúdo de uma página. */
class Pagina {
  constructor() {
    this.ops = [];
  }

  /** Texto numa posição absoluta, com a origem no canto inferior esquerdo. */
  texto(x, y, conteudo, { tamanho = 10, fonte = "normal", cinzento = 0 } = {}) {
    this.ops.push(
      "BT",
      `${cinzento} g`,
      `/${FONTES[fonte]} ${tamanho} Tf`,
      `1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`,
      `(${literal(conteudo)}) Tj`,
      "ET"
    );
    return this;
  }

  /** Texto alinhado à direita de `x`. Usado nas colunas de valores. */
  textoDireita(x, y, conteudo, opcoes = {}) {
    const tamanho = opcoes.tamanho || 10;
    // Largura aproximada da Helvetica: 0,5 do corpo por caracter. Chega para
    // alinhar colunas de números; não se pretende justificação tipográfica.
    const largura = comprimentoWinAnsi(conteudo) * tamanho * 0.5;
    return this.texto(x - largura, y, conteudo, opcoes);
  }

  linha(x1, y1, x2, y2, { espessura = 0.5, cinzento = 0.7 } = {}) {
    this.ops.push(
      `${cinzento} G`,
      `${espessura} w`,
      `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
    );
    return this;
  }

  conteudo() {
    return this.ops.join("\n");
  }
}

/**
 * Monta o ficheiro PDF a partir das páginas.
 *
 * A tabela xref tem de trazer o deslocamento em bytes de cada objeto, daí
 * construir-se o corpo a somar comprimentos em vez de concatenar strings no
 * fim.
 */
function montar(paginas) {
  const objetos = [];
  const numeroPaginas = paginas.length;

  // 1 catálogo, 2 páginas, 3 e 4 fontes, depois cada página e cada conteúdo.
  const idPagina = (i) => 5 + i * 2;
  const idConteudo = (i) => 6 + i * 2;

  objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objetos[2] =
    `<< /Type /Pages /Count ${numeroPaginas} /Kids [` +
    paginas.map((_, i) => `${idPagina(i)} 0 R`).join(" ") +
    "] >>";
  objetos[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objetos[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

  paginas.forEach((pagina, i) => {
    objetos[idPagina(i)] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGURA} ${ALTURA}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idConteudo(i)} 0 R >>`;

    const fluxo = pagina.conteudo();
    objetos[idConteudo(i)] = `<< /Length ${Buffer.byteLength(fluxo, "latin1")} >>\nstream\n${fluxo}\nendstream`;
  });

  const partes = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  let deslocamento = partes[0].length;
  const deslocamentos = [];

  for (let i = 1; i < objetos.length; i += 1) {
    deslocamentos[i] = deslocamento;
    const corpo = Buffer.from(`${i} 0 obj\n${objetos[i]}\nendobj\n`, "latin1");
    partes.push(corpo);
    deslocamento += corpo.length;
  }

  const total = objetos.length;
  let xref = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i += 1) {
    xref += `${String(deslocamentos[i]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${deslocamento}\n%%EOF\n`;

  partes.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(partes);
}

module.exports = { Pagina, montar, LARGURA, ALTURA, literal, comprimentoWinAnsi };
