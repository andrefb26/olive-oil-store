"use strict";

// Diagnóstico de configuração: o que está pronto e o que falta para vender.
//
// Existe porque "está configurado?" tinha antes três respostas possíveis —
// ler o .env, ler o config.js, ou descobrir a meio de uma compra real. Isto
// responde num sítio só, e nunca imprime o valor de nenhum segredo: só se
// está presente ou em falta.
//
//   npm run diagnostico

const config = require("../servidor/config");
const site = require("../src/_data/site.json");
const { metodosConfigurados, pagamentoEmLinhaAtivo } = require("../servidor/lib/pagamentos");
const { escolher } = require("../servidor/lib/faturacao/indice");
const { disponivel: smsDisponivel } = require("../servidor/lib/notificacoes/sms");

const OK = "✓";
const FALTA = "✗";
const AVISO = "!";

let problemas = 0;
let avisos = 0;

function linha(estado, texto, nota) {
  const simbolo = { ok: OK, falta: FALTA, aviso: AVISO }[estado];
  console.log(`  ${simbolo} ${texto}${nota ? `\n      ${nota}` : ""}`);
  if (estado === "falta") problemas += 1;
  if (estado === "aviso") avisos += 1;
}

function titulo(texto) {
  console.log(`\n${texto}`);
  console.log("-".repeat(texto.length));
}

// --- Identificação da empresa ----------------------------------------------
// Obrigatória por lei (DL 7/2004, art. 10.º) e usada no rodapé das faturas.

titulo("Identificação da empresa (src/_data/site.json)");

// Cada padrão é testado contra o valor tal e qual E contra o valor sem
// espaços. Testar só a versão sem espaços deixava passar "Nome do
// responsável" — que é precisamente um dos marcadores a apanhar.
const inventados = [
  ["empresa.nif", site.empresa.nif, /^PT?0{9}$/i],
  ["empresa.matricula", site.empresa.matricula, /^0+$/],
  ["empresa.responsavel", site.empresa.responsavel, /^nome\s*do\s*respons/i],
  ["empresa.designacao", site.empresa.designacao, /^$/],
  ["telefone", site.telefone, /^\+?351?0{9}$/],
];

for (const [campo, valor, padraoInventado] of inventados) {
  const bruto = String(valor ?? "");
  const semEspacos = bruto.replace(/\s/g, "");
  const eExemplo = padraoInventado.test(bruto) || padraoInventado.test(semEspacos);

  if (!valor || eExemplo) {
    linha("falta", `${campo} ainda é um valor de exemplo (${valor})`);
  } else {
    linha("ok", `${campo}: ${valor}`);
  }
}

// As redes sociais apontam para as páginas iniciais dos serviços — links que
// não levam a lado nenhum são piores do que não ter links.
for (const rede of site.redes || []) {
  if (/^https?:\/\/(www\.)?(instagram|facebook)\.com\/?$/.test(rede.url)) {
    linha("aviso", `${rede.titulo} aponta para a página inicial do serviço, não para uma conta`);
  }
}

if (site.morada._NOTA) {
  linha(
    "falta",
    "morada e coordenadas do mapa são de exemplo",
    "Substituir em site.json e confirmar o pin em openstreetmap.org. Apagar o campo _NOTA quando estiver feito."
  );
} else {
  linha("ok", `morada: ${site.morada.rua}, ${site.morada.codigoPostal} ${site.morada.localidade}`);
}

// --- Pagamentos -------------------------------------------------------------

titulo("Pagamentos");

const meios = metodosConfigurados();
if (!pagamentoEmLinhaAtivo()) {
  linha(
    "aviso",
    "nenhum meio de pagamento em linha configurado",
    "O site funciona: a encomenda fica registada e o pagamento combina-se fora. Para vender com pagamento imediato, configurar pelo menos um."
  );
} else {
  linha("ok", `meios ativos: ${meios.join(", ")}`);
}

const esperados = { CARTAO: "Stripe", MBWAY: "Ifthenpay", MULTIBANCO: "Ifthenpay" };
for (const [meio, fornecedor] of Object.entries(esperados)) {
  if (!meios.includes(meio)) linha("aviso", `${meio} desligado (falta a chave do ${fornecedor})`);
}

if (meios.includes("MBWAY") || meios.includes("MULTIBANCO")) {
  if (config.ifthenpay.chaveAntiPhishing) {
    linha("ok", "chave anti-phishing do callback definida");
  } else {
    linha(
      "falta",
      "IFTHENPAY_ANTI_PHISHING_KEY em falta",
      "Sem isto o callback devolve 503 e NENHUM pagamento MB WAY/Multibanco é confirmado."
    );
  }

  if (config.ifthenpay.validadeDias === 0) {
    linha(
      "aviso",
      "IFTHENPAY_VALIDADE_DIAS=0 — referências sem prazo",
      "Uma referência sem fim de vida fica cobrável para sempre."
    );
  }
}

if (config.stripeAtivo && !config.stripe.segredoWebhook) {
  linha(
    "falta",
    "STRIPE_WEBHOOK_SECRET em falta",
    "O pagamento por cartão decorre, mas a encomenda nunca passa a PAGA."
  );
}

// --- Faturação --------------------------------------------------------------

titulo("Faturação");

const faturacao = escolher();
if (faturacao.NOME === "INVOICEXPRESS") {
  linha("ok", "InvoiceXpress configurado (faturação certificada)");
  if (!config.faturacao.invoicexpress.finalizar) {
    linha("aviso", "INVOICEXPRESS_FINALIZAR=0 — documentos ficam em rascunho, sem valor fiscal");
  }
} else {
  linha(
    "aviso",
    "a usar o PDF local (não certificado)",
    "Em Portugal a emissão de faturas exige software certificado pela AT. Definir INVOICEXPRESS_CONTA e INVOICEXPRESS_API_KEY antes de vender."
  );
}

linha("ok", `IVA a ${config.faturacao.ivaPercentagem}% (azeite: 6% Continente, 5% Madeira, 4% Açores)`);

// --- Notificações -----------------------------------------------------------

titulo("Notificações");

if (config.smtp.host) {
  linha("ok", `SMTP: ${config.smtp.host}`);
} else {
  linha(
    config.producao ? "falta" : "aviso",
    "SMTP_HOST em falta",
    "Sem isto os emails vão para a consola em desenvolvimento — e o arranque falha em produção."
  );
}

if (smsDisponivel()) {
  linha("ok", `SMS por ${config.sms.fornecedor}, canal ${config.sms.canal}`);
} else {
  linha("aviso", "SMS desligado — as notificações por telemóvel ficam registadas como IGNORADAS");
}

// --- Segurança --------------------------------------------------------------

titulo("Segurança");

if (config.segredoCookies.startsWith("segredo-de-desenvolvimento")) {
  linha("falta", "COOKIE_SECRET ainda é o de desenvolvimento", "Gerar um: openssl rand -base64 48");
} else {
  linha("ok", "COOKIE_SECRET próprio");
}

if (config.adminInicial.password === "lagar-admin-2025") {
  linha("aviso", "ADMIN_PASSWORD é a de omissão — mudar no primeiro acesso ao painel");
}

if (config.urlApp.startsWith("https://")) {
  linha("ok", `APP_URL: ${config.urlApp}`);
} else {
  linha(
    config.producao ? "falta" : "aviso",
    `APP_URL em http:// (${config.urlApp})`,
    "Em produção tem de ser https:// — os links de faturas e de encomendas saem daqui."
  );
}

// --- Resumo -----------------------------------------------------------------

console.log("");
if (problemas === 0 && avisos === 0) {
  console.log(`${OK} Tudo configurado.`);
} else {
  console.log(`${problemas} por resolver, ${avisos} aviso(s).`);
  if (problemas > 0) console.log(`\nOs ${FALTA} impedem a loja de funcionar corretamente em produção.`);
}
console.log("");

// Código de saída diferente de 0 permite usar isto num CI ou num deploy.
process.exit(problemas > 0 ? 1 : 0);
