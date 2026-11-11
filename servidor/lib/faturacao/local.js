"use strict";

// Fatura/Recibo gerada localmente, em PDF.
//
// ---------------------------------------------------------------------------
// AVISO FISCAL — LER ANTES DE USAR EM PRODUÇÃO
// ---------------------------------------------------------------------------
// Em Portugal, a emissão de faturas a consumidores exige software certificado
// pela Autoridade Tributária (Portaria 363/2010 e alterações). ESTE MÓDULO NÃO
// É CERTIFICADO e o documento que gera NÃO tem ATCUD nem código QR.
//
// Serve dois propósitos legítimos:
//   • desenvolvimento, para ver o fluxo completo sem contas externas;
//   • rede de segurança, para o cliente ficar com um comprovativo quando o
//     fornecedor certificado está indisponível — a fatura fiscal é emitida
//     depois, e o documento é marcado como provisório.
//
// Em produção, configure INVOICEXPRESS_CONTA e INVOICEXPRESS_API_KEY.
// ---------------------------------------------------------------------------

const fs = require("fs/promises");
const path = require("path");

const config = require("../../config");
const site = require("../../../src/_data/site.json");
const { formatar, paraEuros } = require("../dinheiro");
const { Pagina, montar, LARGURA } = require("./pdf");
const { titulo: tituloMetodoEntrega } = require("./comum");

const NOME = "LOCAL";

const MARGEM = 50;
const DIREITA = LARGURA - MARGEM;

function configurado() {
  // Não precisa de nada: é sempre o último recurso.
  return true;
}

function dataPt(data) {
  return new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" }).format(new Date(data));
}

/**
 * Decompõe um valor COM IVA incluído em base tributável e IVA.
 *
 * Os cêntimos são atribuídos à base por subtração, para que base + iva dê
 * sempre exatamente o total — arredondar os dois em separado produz faturas
 * que não fecham por um cêntimo.
 */
function decompor(totalComIva, percentagem) {
  const iva = Math.round(totalComIva - totalComIva / (1 + percentagem / 100));
  return { base: totalComIva - iva, iva };
}

/** Morada de faturação: a específica, ou a de entrega, ou nada. */
function moradaFaturacao(encomenda) {
  if (encomenda.faturacaoMorada) {
    return {
      nome: encomenda.faturacaoNome || encomenda.nome,
      morada: encomenda.faturacaoMorada,
      codigoPostal: encomenda.faturacaoCodigoPostal,
      localidade: encomenda.faturacaoLocalidade,
    };
  }
  if (encomenda.morada) {
    return {
      nome: encomenda.nomeDestinatario || encomenda.nome,
      morada: encomenda.morada,
      codigoPostal: encomenda.codigoPostal,
      localidade: encomenda.localidade,
    };
  }
  return { nome: encomenda.nome, morada: null, codigoPostal: null, localidade: null };
}

/** Desenha o documento e devolve o Buffer do PDF. */
function desenhar(encomenda, { numero }) {
  const pagina = new Pagina();
  const iva = config.faturacao.ivaPercentagem;
  let y = 790;

  // --- Emitente ------------------------------------------------------------
  pagina.texto(MARGEM, y, site.empresa.designacao, { tamanho: 15, fonte: "negrito" });
  y -= 16;
  pagina.texto(MARGEM, y, `${site.morada.rua}, ${site.morada.lugar}`, { tamanho: 9, cinzento: 0.35 });
  y -= 11;
  pagina.texto(MARGEM, y, `${site.morada.codigoPostal} ${site.morada.localidade}`, { tamanho: 9, cinzento: 0.35 });
  y -= 11;
  pagina.texto(MARGEM, y, `NIF ${site.empresa.nif}  ·  ${site.email}`, { tamanho: 9, cinzento: 0.35 });

  // --- Identificação do documento -----------------------------------------
  pagina.textoDireita(DIREITA, 790, "FATURA / RECIBO", { tamanho: 15, fonte: "negrito" });
  pagina.textoDireita(DIREITA, 772, numero, { tamanho: 10 });
  pagina.textoDireita(DIREITA, 758, dataPt(new Date()), { tamanho: 9, cinzento: 0.35 });
  pagina.textoDireita(DIREITA, 744, `Encomenda ${encomenda.numero}`, { tamanho: 9, cinzento: 0.35 });

  y -= 30;
  pagina.linha(MARGEM, y, DIREITA, y);
  y -= 24;

  // --- Adquirente ----------------------------------------------------------
  const cliente = moradaFaturacao(encomenda);
  pagina.texto(MARGEM, y, "Cliente", { tamanho: 8, fonte: "negrito", cinzento: 0.45 });
  y -= 14;
  pagina.texto(MARGEM, y, cliente.nome, { tamanho: 10 });
  y -= 12;
  if (cliente.morada) {
    pagina.texto(MARGEM, y, cliente.morada, { tamanho: 9, cinzento: 0.35 });
    y -= 11;
    pagina.texto(MARGEM, y, `${cliente.codigoPostal || ""} ${cliente.localidade || ""}`.trim(), { tamanho: 9, cinzento: 0.35 });
    y -= 11;
  }
  // "Consumidor final" é o que a lei manda escrever quando não há NIF.
  pagina.texto(MARGEM, y, `NIF: ${encomenda.nif || "999999990 (consumidor final)"}`, { tamanho: 9, cinzento: 0.35 });

  y -= 32;

  // --- Cabeçalho das linhas ------------------------------------------------
  const colQtd = 330;
  const colUnit = 430;
  const colTotal = DIREITA;

  pagina.texto(MARGEM, y, "Descrição", { tamanho: 8, fonte: "negrito", cinzento: 0.45 });
  pagina.textoDireita(colQtd, y, "Qtd.", { tamanho: 8, fonte: "negrito", cinzento: 0.45 });
  pagina.textoDireita(colUnit, y, "Preço unit.", { tamanho: 8, fonte: "negrito", cinzento: 0.45 });
  pagina.textoDireita(colTotal, y, "Total", { tamanho: 8, fonte: "negrito", cinzento: 0.45 });
  y -= 6;
  pagina.linha(MARGEM, y, DIREITA, y);
  y -= 16;

  for (const linha of encomenda.linhas) {
    pagina.texto(MARGEM, y, `${linha.nomeProduto} · ${linha.volume}`, { tamanho: 10 });
    pagina.textoDireita(colQtd, y, String(linha.quantidade), { tamanho: 10 });
    pagina.textoDireita(colUnit, y, formatar(linha.precoUnitarioCentimos), { tamanho: 10 });
    pagina.textoDireita(colTotal, y, formatar(linha.precoUnitarioCentimos * linha.quantidade), { tamanho: 10 });
    y -= 16;
  }

  if (encomenda.custoEnvioCentimos > 0) {
    pagina.texto(MARGEM, y, `Portes de envio · ${tituloMetodoEntrega(encomenda.metodoEntrega)}`, { tamanho: 10 });
    pagina.textoDireita(colQtd, y, "1", { tamanho: 10 });
    pagina.textoDireita(colUnit, y, formatar(encomenda.custoEnvioCentimos), { tamanho: 10 });
    pagina.textoDireita(colTotal, y, formatar(encomenda.custoEnvioCentimos), { tamanho: 10 });
    y -= 16;
  }

  // --- Totais --------------------------------------------------------------
  y -= 6;
  pagina.linha(colUnit - 60, y, DIREITA, y);
  y -= 18;

  const { base, iva: valorIva } = decompor(encomenda.totalCentimos, iva);
  pagina.textoDireita(colUnit, y, "Base tributável", { tamanho: 9, cinzento: 0.35 });
  pagina.textoDireita(colTotal, y, formatar(base), { tamanho: 9 });
  y -= 14;
  pagina.textoDireita(colUnit, y, `IVA (${iva}%)`, { tamanho: 9, cinzento: 0.35 });
  pagina.textoDireita(colTotal, y, formatar(valorIva), { tamanho: 9 });
  y -= 18;
  pagina.textoDireita(colUnit, y, "Total a pagar", { tamanho: 11, fonte: "negrito" });
  pagina.textoDireita(colTotal, y, formatar(encomenda.totalCentimos), { tamanho: 11, fonte: "negrito" });

  // --- Rodapé --------------------------------------------------------------
  pagina.texto(MARGEM, 90, "Recibo — documento pago na íntegra.", { tamanho: 9, cinzento: 0.35 });
  pagina.linha(MARGEM, 74, DIREITA, 74);
  pagina.texto(
    MARGEM,
    58,
    "Documento provisório sem valor fiscal: emitido por software não certificado pela AT.",
    { tamanho: 7.5, cinzento: 0.5 }
  );
  pagina.texto(MARGEM, 46, `${site.empresa.designacao} · ${site.empresa.conservatoria} · Matrícula ${site.empresa.matricula}`, {
    tamanho: 7.5,
    cinzento: 0.5,
  });

  return montar([pagina]);
}

/**
 * Emite o documento e grava-o em disco.
 *
 * Devolve o que a tabela Fatura precisa. O `numero` é local e leva o prefixo
 * "PROV" de propósito: nunca pode ser confundido com uma série fiscal real.
 */
async function emitir({ encomenda }) {
  const numero = `PROV ${encomenda.numero}`;
  const pdf = desenhar(encomenda, { numero });

  const diretorio = config.faturacao.diretorio;
  await fs.mkdir(diretorio, { recursive: true });

  // O nome vem do id (cuid), não de nada que o utilizador escreva — não há
  // caminho para um "../" chegar aqui.
  const ficheiro = `${encomenda.id}.pdf`;
  await fs.writeFile(path.join(diretorio, ficheiro), pdf);

  return {
    fornecedor: NOME,
    numero,
    ficheiro,
    externaId: null,
    urlExterna: null,
    totalCentimos: encomenda.totalCentimos,
  };
}

module.exports = { NOME, configurado, emitir, desenhar, decompor, moradaFaturacao };
