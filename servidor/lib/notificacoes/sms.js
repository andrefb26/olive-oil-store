"use strict";

// Envio de SMS e WhatsApp.
//
// ---------------------------------------------------------------------------
// PONTO DE EXTENSÃO
// ---------------------------------------------------------------------------
// O adaptador ativo é escolhido por SMS_FORNECEDOR. Para trocar de gateway
// (SMSBros, Eupago SMS, uma API de WhatsApp Business), acrescenta-se um
// objeto com { configurado(), enviar({ para, texto, canal }) } ao registo em
// baixo. Nada fora deste ficheiro sabe quem envia as mensagens.
//
// A API da Twilio é chamada por HTTP direto em vez da biblioteca oficial: são
// dois campos num formulário, e não vale a pena mais uma dependência (nem
// mais uma superfície de atualização) por causa disso.
// ---------------------------------------------------------------------------

const config = require("../../config");

// A Twilio corta SMS em segmentos de 160 caracteres (70 se houver acentos
// fora do GSM-7). Truncar aqui é preferível a receber uma fatura com três
// segmentos por mensagem — e as mensagens são escritas para caber.
const COMPRIMENTO_MAXIMO = 320;

const twilio = {
  nome: "TWILIO",

  configurado() {
    const { contaSid, authToken, remetente, remetenteWhatsapp } = config.sms.twilio;
    return Boolean(contaSid && authToken && (remetente || remetenteWhatsapp));
  },

  async enviar({ para, texto, canal }) {
    const { contaSid, authToken, remetente, remetenteWhatsapp } = config.sms.twilio;
    const whatsapp = canal === "WHATSAPP";

    const de = whatsapp ? remetenteWhatsapp : remetente;
    if (!de) throw new Error(`Sem remetente configurado para o canal ${canal}.`);

    const corpo = new URLSearchParams({
      To: whatsapp ? `whatsapp:${para}` : para,
      Body: texto,
    });

    // Um Messaging Service (MG…) vai em MessagingServiceSid, não em From.
    if (!whatsapp && de.startsWith("MG")) corpo.set("MessagingServiceSid", de);
    else corpo.set("From", whatsapp ? de : de);

    const resposta = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(contaSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          // Basic com o SID como utilizador — é assim que a Twilio autentica.
          Authorization: `Basic ${Buffer.from(`${contaSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: corpo,
        signal: AbortSignal.timeout(15000),
      }
    );

    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      // A mensagem da Twilio é legível e não traz segredos; o corpo inteiro
      // traria o texto enviado, que pode conter a referência de pagamento.
      throw new Error(dados.message || `Twilio devolveu ${resposta.status}.`);
    }

    return { externaId: dados.sid || null };
  },
};

const ADAPTADORES = { TWILIO: twilio };

function adaptador() {
  return ADAPTADORES[config.sms.fornecedor] || null;
}

/** Há gateway configurado? O checkout usa isto para não prometer o que não cumpre. */
function disponivel() {
  const escolhido = adaptador();
  return Boolean(escolhido && escolhido.configurado());
}

/**
 * Envia uma mensagem. Devolve { estado, fornecedor, externaId, falhaMotivo }.
 *
 * NUNCA lança: quem chama são os fluxos de encomenda e pagamento, e um SMS
 * que não sai não pode desfazer uma compra. A falha fica registada na tabela
 * Notificacao, que é onde se vai procurar quando o cliente diz que não
 * recebeu nada.
 */
async function enviarSms({ para, texto, canal = config.sms.canal }) {
  const escolhido = adaptador();

  if (!escolhido || !escolhido.configurado()) {
    if (!config.producao) {
      console.log("\n--- SMS (desenvolvimento) ---------------------------------");
      console.log(`Para:  ${para}`);
      console.log(`Canal: ${canal}`);
      console.log(texto);
      console.log("-----------------------------------------------------------\n");
      return { estado: "IGNORADA", fornecedor: null, externaId: null, falhaMotivo: "Sem gateway configurado (desenvolvimento)." };
    }
    return { estado: "IGNORADA", fornecedor: null, externaId: null, falhaMotivo: "Sem gateway de SMS configurado." };
  }

  if (!para) {
    return { estado: "IGNORADA", fornecedor: escolhido.nome, externaId: null, falhaMotivo: "Sem número de telefone." };
  }

  try {
    const { externaId } = await escolhido.enviar({
      para,
      texto: texto.slice(0, COMPRIMENTO_MAXIMO),
      canal,
    });
    return { estado: "ENVIADA", fornecedor: escolhido.nome, externaId, falhaMotivo: null };
  } catch (erro) {
    console.error("[sms] falha ao enviar:", erro.message);
    return { estado: "FALHADA", fornecedor: escolhido.nome, externaId: null, falhaMotivo: erro.message };
  }
}

module.exports = { enviarSms, disponivel, COMPRIMENTO_MAXIMO };
