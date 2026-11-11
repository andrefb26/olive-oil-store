"use strict";

// Leitura e validação das variáveis de ambiente. Falhar aqui, no arranque, é
// melhor do que descobrir a meio de um checkout que falta um segredo.

require("dotenv").config();

const path = require("path");

const producao = process.env.NODE_ENV === "production";
const testes = process.env.NODE_ENV === "test";

function obrigatorio(nome, valorPorOmissao) {
  const valor = process.env[nome] || valorPorOmissao;
  if (!valor) {
    throw new Error(`Falta a variável de ambiente ${nome}. Ver .env.example.`);
  }
  if (producao && valor === valorPorOmissao) {
    throw new Error(`${nome} tem de ser definida em produção (o valor de omissão é só para desenvolvimento).`);
  }
  return valor;
}

function lerUrlApp() {
  const url = process.env.APP_URL || "http://localhost:3000";
  // Em produção o site serve só HTTPS. Se o APP_URL ficasse em http://, os
  // links de recuperação de password e os retornos do pagamento apontariam
  // para um endereço que o próprio servidor redireciona — melhor falhar já.
  if (producao && !url.startsWith("https://")) {
    throw new Error("APP_URL tem de usar https:// em produção.");
  }
  return url.replace(/\/$/, "");
}

// O prefixo __Host- obriga o browser a exigir Secure, Path=/ e ausência de
// Domain — exactamente o que os três cookies já fazem em produção. Em
// desenvolvimento não há Secure, e com o prefixo o cookie seria recusado.
const prefixoCookie = producao ? "__Host-" : "";

module.exports = {
  producao,
  testes,
  porta: Number(process.env.PORT || 3000),
  urlApp: lerUrlApp(),

  // Redirecionar/recusar pedidos em HTTP simples. FORCAR_HTTPS=0 permite
  // desligar em cenários de teste em produção sem proxy TLS à frente.
  forcarHttps: producao && process.env.FORCAR_HTTPS !== "0",

  // Assina os cookies (sessão e carrinho).
  segredoCookies: obrigatorio("COOKIE_SECRET", "segredo-de-desenvolvimento-trocar-em-producao"),

  cookieSessao: {
    nome: `${prefixoCookie}sessao`,
    // 30 dias, renovados a cada visita.
    duracaoMs: 30 * 24 * 60 * 60 * 1000,
  },

  cookieCarrinho: {
    nome: `${prefixoCookie}carrinho`,
    duracaoMs: 7 * 24 * 60 * 60 * 1000,
  },

  nomeCookieCsrf: `${prefixoCookie}csrf`,

  // --- Stripe --------------------------------------------------------------
  // Sem chave secreta o site funciona na mesma: o checkout volta ao fluxo
  // anterior ("combinamos o pagamento") e a suite de testes corre sem conta
  // Stripe. Em produção as três chaves são obrigatórias.
  stripeAtivo: Boolean(process.env.STRIPE_SECRET_KEY),
  stripe: {
    chaveSecreta: producao
      ? obrigatorio("STRIPE_SECRET_KEY")
      : process.env.STRIPE_SECRET_KEY || null,
    chavePublicavel: producao
      ? obrigatorio("STRIPE_PUBLISHABLE_KEY")
      : process.env.STRIPE_PUBLISHABLE_KEY || null,
    segredoWebhook: producao
      ? obrigatorio("STRIPE_WEBHOOK_SECRET")
      : process.env.STRIPE_WEBHOOK_SECRET || null,
    moeda: (process.env.STRIPE_MOEDA || "eur").toLowerCase(),
  },

  // --- Email ---------------------------------------------------------------
  // Sem SMTP_HOST o envio escreve na consola (só em desenvolvimento).
  smtp: {
    host: process.env.SMTP_HOST || null,
    porta: Number(process.env.SMTP_PORT || 587),
    utilizador: process.env.SMTP_USER || null,
    password: process.env.SMTP_PASS || null,
    remetente: process.env.SMTP_FROM || "Lagar Exemplo <nao-responder@localhost>",
  },

  // --- Ifthenpay (MB WAY e Referência Multibanco) --------------------------
  // Cada método tem a sua chave; ativar um não obriga a ativar o outro. Sem
  // chave, o método simplesmente não aparece no checkout — o site nunca
  // rebenta por falta de configuração de um meio de pagamento.
  ifthenpay: {
    chaveMbway: process.env.IFTHENPAY_MBWAY_KEY || null,
    chaveMultibanco: process.env.IFTHENPAY_MULTIBANCO_KEY || null,
    // Validado em cada callback. Sem isto, qualquer pessoa que descubra o URL
    // do webhook consegue marcar encomendas como pagas.
    chaveAntiPhishing: process.env.IFTHENPAY_ANTI_PHISHING_KEY || null,
    // Dias até a referência Multibanco expirar. 0 = sem validade.
    validadeDias: Number(process.env.IFTHENPAY_VALIDADE_DIAS || 3),
    urlBase: process.env.IFTHENPAY_URL_BASE || "https://api.ifthenpay.com",
  },

  // --- Faturação -----------------------------------------------------------
  // Sem conta no fornecedor certificado, o sistema gera um PDF local.
  //
  // ATENÇÃO FISCAL: em Portugal a emissão de faturas a consumidores exige
  // software certificado pela AT. O PDF local serve para desenvolvimento e
  // como rede de segurança quando o fornecedor está indisponível — não
  // substitui a certificação.
  faturacao: {
    fornecedor: (process.env.FATURACAO_FORNECEDOR || "AUTO").toUpperCase(),
    // Taxa de IVA dos produtos, em percentagem. O azeite está na taxa
    // reduzida (6% no Continente, 5% na Madeira, 4% nos Açores). Os preços do
    // catálogo são COM IVA incluído — a fatura decompõe-nos.
    ivaPercentagem: Number(process.env.IVA_PERCENTAGEM || 6),
    invoicexpress: {
      conta: process.env.INVOICEXPRESS_CONTA || null,
      chaveApi: process.env.INVOICEXPRESS_API_KEY || null,
      // Emitir e finalizar o documento, em vez de o deixar em rascunho.
      finalizar: process.env.INVOICEXPRESS_FINALIZAR !== "0",
    },
    // Onde ficam os PDFs gerados localmente. Fora de _site/, que é apagado
    // a cada build, e fora do que o express.static serve — o acesso é sempre
    // mediado por uma rota que verifica o token ou a sessão.
    diretorio: process.env.FATURAS_DIR || path.join(__dirname, "..", "dados", "faturas"),
  },

  // --- SMS / WhatsApp ------------------------------------------------------
  // Sem SID/token, as notificações por telemóvel são registadas como
  // IGNORADAS e a compra segue na mesma. Um SMS que não sai nunca pode
  // impedir um pagamento de ser confirmado.
  sms: {
    fornecedor: (process.env.SMS_FORNECEDOR || "TWILIO").toUpperCase(),
    twilio: {
      contaSid: process.env.TWILIO_ACCOUNT_SID || null,
      authToken: process.env.TWILIO_AUTH_TOKEN || null,
      // Remetente: número comprado, alfanumérico ("LagarEx") ou Messaging
      // Service SID (MG…). O alfanumérico é o mais barato em Portugal, mas
      // não recebe respostas.
      remetente: process.env.TWILIO_REMETENTE || null,
      // Remetente de WhatsApp, ex.: "whatsapp:+14155238886". Só usado quando
      // o canal pedido é WHATSAPP.
      remetenteWhatsapp: process.env.TWILIO_WHATSAPP_REMETENTE || null,
    },
    // Canal preferido para notificações transacionais: SMS | WHATSAPP.
    canal: (process.env.SMS_CANAL || "SMS").toUpperCase(),
  },

  // Versão dos termos em vigor. Muda quando os termos mudam: as encomendas
  // guardam a versão aceite, e é isso que torna a aceitação demonstrável.
  termosVersao: process.env.TERMOS_VERSAO || "2026-09",

  // Validade do link de recuperação de password.
  recuperacaoValidadeMs: 60 * 60 * 1000,

  // Conta de administrador criada pelo seed.
  adminInicial: {
    nome: process.env.ADMIN_NOME || "Administrador",
    email: process.env.ADMIN_EMAIL || "admin@lagar.example",
    password: process.env.ADMIN_PASSWORD || "lagar-admin-2025",
  },
};
