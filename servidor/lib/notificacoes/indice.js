"use strict";

// Ponto único de saída das notificações transacionais.
//
// Três garantias, todas aprendidas à custa de casos reais:
//
//  1. NUNCA LANÇA. Quem chama isto são o checkout e os webhooks de pagamento.
//     Um gateway de SMS em baixo não pode fazer um pagamento confirmado
//     parecer falhado, nem provocar um 500 que faça o fornecedor repetir o
//     evento em ciclo.
//
//  2. TUDO FICA REGISTADO. A tabela Notificacao guarda o que saiu, para quem,
//     por que canal e com que resultado. É o que permite responder a "o
//     cliente diz que não recebeu a referência".
//
//  3. NÃO REPETE. O @@unique([encomendaId, canal, evento]) transforma "já foi
//     enviado?" num create que falha com P2002 — sem a corrida de um
//     ler-depois-escrever. Um webhook repetido não gera um segundo SMS.

const prisma = require("../prisma");
const config = require("../../config");
const { enviarEmail } = require("../email");
const { enviarSms } = require("./sms");
const { MODELOS } = require("./modelos");

/** Eventos em que também se envia SMS. Os restantes ficam só em email. */
const EVENTOS_COM_SMS = new Set([
  "ENCOMENDA_CRIADA",
  "PAGAMENTO_CONFIRMADO",
  "FATURA_EMITIDA",
  "ENCOMENDA_EXPEDIDA",
  "PRONTA_LEVANTAMENTO",
]);

/**
 * Reserva o par (encomenda, canal, evento).
 *
 * Devolve false quando já foi enviado. O registo é criado ANTES do envio, com
 * estado provisório: se o processo morrer a meio, o pior que acontece é uma
 * notificação não sair — melhor do que sair duas vezes com uma referência de
 * pagamento.
 */
async function reservar({ encomendaId, canal, evento, destino }) {
  try {
    return await prisma.notificacao.create({
      data: { encomendaId: encomendaId || null, canal, evento, destino, estado: "ENVIADA" },
    });
  } catch (erro) {
    if (erro.code === "P2002") return null;
    throw erro;
  }
}

async function concluir(registo, resultado) {
  await prisma.notificacao.update({
    where: { id: registo.id },
    data: {
      estado: resultado.estado,
      fornecedor: resultado.fornecedor || null,
      externaId: resultado.externaId || null,
      falhaMotivo: resultado.falhaMotivo || null,
    },
  });
}

/**
 * Dispara um evento por email e, quando aplicável, por SMS/WhatsApp.
 *
 * `dados` chega tal e qual ao modelo — ver notificacoes/modelos.js para o que
 * cada evento espera. Devolve um resumo por canal, útil nos testes e no
 * painel; nunca lança.
 */
async function notificar(evento, dados = {}) {
  const resumo = { email: null, sms: null };

  try {
    const modelo = MODELOS[evento];
    if (!modelo) throw new Error(`Evento de notificação desconhecido: ${evento}`);

    const { encomenda } = dados;
    const mensagem = modelo(dados);
    const encomendaId = encomenda?.id || null;

    // --- Email ---------------------------------------------------------
    const email = encomenda?.email;
    if (email) {
      const registo = await reservar({ encomendaId, canal: "EMAIL", evento, destino: email });
      if (registo) {
        try {
          await enviarEmail({ para: email, assunto: mensagem.assunto, texto: mensagem.texto });
          resumo.email = { estado: "ENVIADA" };
          await concluir(registo, { estado: "ENVIADA" });
        } catch (erro) {
          console.error(`[notificacoes] email ${evento} falhou:`, erro.message);
          resumo.email = { estado: "FALHADA", motivo: erro.message };
          await concluir(registo, { estado: "FALHADA", falhaMotivo: erro.message });
        }
      } else {
        resumo.email = { estado: "REPETIDA" };
      }
    }

    // --- SMS / WhatsApp ------------------------------------------------
    const telefone = encomenda?.telefone;
    if (telefone && EVENTOS_COM_SMS.has(evento)) {
      const canal = config.sms.canal;
      const registo = await reservar({ encomendaId, canal, evento, destino: telefone });
      if (registo) {
        // enviarSms já não lança — devolve sempre um estado.
        const resultado = await enviarSms({ para: telefone, texto: mensagem.sms, canal });
        resumo.sms = { estado: resultado.estado, motivo: resultado.falhaMotivo };
        await concluir(registo, resultado);
      } else {
        resumo.sms = { estado: "REPETIDA" };
      }
    }
  } catch (erro) {
    // Rede de segurança final: nem um bug num modelo pode derrubar um
    // checkout ou fazer um webhook devolver 500.
    console.error(`[notificacoes] ${evento} falhou por completo:`, erro.message);
  }

  return resumo;
}

module.exports = { notificar, EVENTOS_COM_SMS };
