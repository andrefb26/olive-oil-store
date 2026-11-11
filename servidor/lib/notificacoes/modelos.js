"use strict";

// O texto de cada notificação, num sítio só.
//
// Cada evento produz email e SMS a partir dos mesmos dados, para que não haja
// um caminho em que o cliente recebe a referência Multibanco por email mas um
// SMS a dizer outra coisa.
//
// Regras de escrita:
//  • O SMS é curto de propósito — cada 160 caracteres é um segmento faturado.
//  • Nenhuma mensagem inclui dados que não devam viver num registo de gateway:
//    nada de moradas completas nem de NIF.
//  • Todos os links são absolutos, a partir de config.urlApp.

const config = require("../../config");
const { formatar } = require("../dinheiro");
const { titulo: tituloTransportadora, urlRastreio } = require("../transportadoras");

const ASSINATURA = "Lagar Exemplo";

/** Link para o cliente ver a encomenda — com token quando não há conta. */
function linkEncomenda(encomenda, tokenAcesso) {
  return tokenAcesso
    ? `${config.urlApp}/encomenda/${encomenda.id}?t=${tokenAcesso}`
    : `${config.urlApp}/conta/encomendas/${encomenda.id}`;
}

function linkFatura(fatura, tokenFatura) {
  return `${config.urlApp}/faturas/${fatura.id}?t=${tokenFatura}`;
}

function primeiroNome(nome) {
  return String(nome || "").trim().split(/\s+/)[0] || "cliente";
}

/** Bloco com as instruções de pagamento pendente, quando as há. */
function instrucoesPagamento(pagamento) {
  if (!pagamento || pagamento.estado === "PAGO") return { email: "", sms: "" };

  if (pagamento.metodo === "MULTIBANCO" && pagamento.mbEntidade && pagamento.mbReferencia) {
    const validade = pagamento.expiraEm
      ? `\nValidade: ${new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" }).format(pagamento.expiraEm)}`
      : "";
    return {
      email:
        `\nPague por Multibanco (Homebanking ou caixa automática):\n` +
        `  Entidade:   ${pagamento.mbEntidade}\n` +
        `  Referência: ${pagamento.mbReferencia}\n` +
        `  Montante:   ${formatar(pagamento.montanteCentimos)}${validade}\n`,
      sms:
        `Multibanco Ent.${pagamento.mbEntidade} Ref.${pagamento.mbReferencia} ` +
        `${formatar(pagamento.montanteCentimos)}.`,
    };
  }

  if (pagamento.metodo === "MBWAY") {
    return {
      email:
        `\nEnviámos um pedido de pagamento MB WAY para o seu telemóvel.\n` +
        `Abra a aplicação MB WAY e confirme ${formatar(pagamento.montanteCentimos)}.\n`,
      sms: `Confirme ${formatar(pagamento.montanteCentimos)} na app MB WAY.`,
    };
  }

  return { email: "", sms: "" };
}

/** Encomenda registada. Ainda não está paga — daí as instruções. */
function encomendaCriada({ encomenda, pagamento, tokenAcesso }) {
  const instrucoes = instrucoesPagamento(pagamento);
  const link = linkEncomenda(encomenda, tokenAcesso);

  const levantamento = encomenda.metodoEntrega === "LEVANTAMENTO_LOCAL";
  const entrega = levantamento
    ? "Assim que estiver pronta, avisamos para levantar no lagar."
    : "Assim que seguir, enviamos o código de rastreio.";

  return {
    assunto: `Encomenda ${encomenda.numero} registada`,
    texto:
      `Olá ${primeiroNome(encomenda.nome)},\n\n` +
      `Recebemos a sua encomenda ${encomenda.numero}, no total de ` +
      `${formatar(encomenda.totalCentimos)}.\n` +
      instrucoes.email +
      `\n${entrega}\n\n` +
      `Acompanhe aqui: ${link}\n\n` +
      `Obrigado,\n${ASSINATURA}`,
    sms:
      `${ASSINATURA}: encomenda ${encomenda.numero} registada, ` +
      `${formatar(encomenda.totalCentimos)}. ${instrucoes.sms} ${link}`.replace(/\s+/g, " ").trim(),
  };
}

/** Pagamento confirmado. */
function pagamentoConfirmado({ encomenda, tokenAcesso }) {
  const link = linkEncomenda(encomenda, tokenAcesso);
  return {
    assunto: `Pagamento confirmado — encomenda ${encomenda.numero}`,
    texto:
      `Olá ${primeiroNome(encomenda.nome)},\n\n` +
      `Recebemos o pagamento de ${formatar(encomenda.totalCentimos)} da encomenda ` +
      `${encomenda.numero}. Vamos começar a prepará-la.\n\n` +
      `Acompanhe aqui: ${link}\n\n` +
      `Obrigado,\n${ASSINATURA}`,
    sms:
      `${ASSINATURA}: pagamento de ${formatar(encomenda.totalCentimos)} confirmado ` +
      `(encomenda ${encomenda.numero}). ${link}`,
  };
}

/** Fatura emitida, com o link direto para o PDF. */
function faturaEmitida({ encomenda, fatura, tokenFatura }) {
  const link = fatura.urlExterna || linkFatura(fatura, tokenFatura);
  const numero = fatura.numero ? ` ${fatura.numero}` : "";
  return {
    assunto: `Fatura${numero} — encomenda ${encomenda.numero}`,
    texto:
      `Olá ${primeiroNome(encomenda.nome)},\n\n` +
      `A fatura${numero} da encomenda ${encomenda.numero} já está disponível.\n\n` +
      `Descarregar: ${link}\n\n` +
      `Obrigado,\n${ASSINATURA}`,
    sms: `${ASSINATURA}: fatura${numero} da encomenda ${encomenda.numero}. Descarregue em ${link}`,
  };
}

/** Encomenda expedida, com o rastreio da transportadora. */
function encomendaExpedida({ encomenda, tokenAcesso }) {
  const url = urlRastreio(encomenda.transportadora, encomenda.codigoRastreio);
  const nomeTransportadora = tituloTransportadora(encomenda.transportadora);
  const link = linkEncomenda(encomenda, tokenAcesso);

  // Sem link público de seguimento, o código sozinho ainda serve — o cliente
  // usa-o no balcão ou ao telefone.
  const rastreio = url
    ? `Siga a entrega em: ${url}`
    : `Código de rastreio: ${encomenda.codigoRastreio}`;

  return {
    assunto: `Encomenda ${encomenda.numero} a caminho`,
    texto:
      `Olá ${primeiroNome(encomenda.nome)},\n\n` +
      `A encomenda ${encomenda.numero} seguiu hoje por ${nomeTransportadora}.\n\n` +
      `${rastreio}\n` +
      (url ? `Código de rastreio: ${encomenda.codigoRastreio}\n` : "") +
      `\nDetalhes da encomenda: ${link}\n\n` +
      `Obrigado,\n${ASSINATURA}`,
    sms:
      `${ASSINATURA}: encomenda ${encomenda.numero} expedida por ${nomeTransportadora}. ` +
      (url ? url : `Rastreio ${encomenda.codigoRastreio}`),
  };
}

/** Pronta para levantamento no lagar. */
function prontaLevantamento({ encomenda, tokenAcesso }) {
  const site = require("../../../src/_data/site.json");
  const morada = `${site.morada.rua}, ${site.morada.lugar}, ${site.morada.codigoPostal} ${site.morada.localidade}`;
  const horario = site.horario.map((p) => `${p.dias}: ${p.horas}`).join("\n  ");

  return {
    assunto: `Encomenda ${encomenda.numero} pronta para levantar`,
    texto:
      `Olá ${primeiroNome(encomenda.nome)},\n\n` +
      `A encomenda ${encomenda.numero} já está pronta para levantar no lagar.\n\n` +
      `  ${morada}\n\n` +
      `Horário:\n  ${horario}\n\n` +
      `Traga consigo o número da encomenda. Detalhes: ${linkEncomenda(encomenda, tokenAcesso)}\n\n` +
      `Obrigado,\n${ASSINATURA}`,
    sms:
      `${ASSINATURA}: encomenda ${encomenda.numero} pronta para levantar em ${site.morada.lugar}. ` +
      `Traga o número da encomenda.`,
  };
}

const MODELOS = {
  ENCOMENDA_CRIADA: encomendaCriada,
  PAGAMENTO_CONFIRMADO: pagamentoConfirmado,
  FATURA_EMITIDA: faturaEmitida,
  ENCOMENDA_EXPEDIDA: encomendaExpedida,
  PRONTA_LEVANTAMENTO: prontaLevantamento,
};

module.exports = { MODELOS, instrucoesPagamento, linkEncomenda, linkFatura, primeiroNome };
