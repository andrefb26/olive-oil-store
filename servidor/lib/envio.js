"use strict";

// Métodos de entrega e cálculo de portes.
//
// ---------------------------------------------------------------------------
// PONTO DE EXTENSÃO
// ---------------------------------------------------------------------------
// Os portes são calculados por escalão de peso e zona de destino, a partir da
// tabela TarifaEnvio (editável em /painel/definicoes). Para ligar a API de uma
// transportadora a sério, basta substituir o corpo de calcularCustoEnvio():
// as rotas, o checkout e as vistas recebem sempre um custo em cêntimos
// calculado no servidor e não precisam de saber de onde vem.
//
// Nada aqui aceita valores vindos do cliente. O peso vem do catálogo, o preço
// vem do catálogo e a zona é derivada do código postal.
// ---------------------------------------------------------------------------

const prisma = require("./prisma");

const CHAVE_CUSTO_TRANSPORTADORA = "envio.transportadora.custoCentimos";
const CUSTO_TRANSPORTADORA_OMISSAO = 500; // 5,00 €

// Peso assumido quando um produto antigo ainda não o tem preenchido.
const PESO_OMISSAO_GRAMAS = 500;

// Suplemento por cada quilo (ou fração) acima do escalão mais alto da zona.
const CHAVE_SUPLEMENTO_KG = "envio.suplementoPorKgCentimos";
const SUPLEMENTO_KG_OMISSAO = 150; // 1,50 €

const ZONAS = {
  CONTINENTE: { valor: "CONTINENTE", titulo: "Portugal Continental" },
  MADEIRA: { valor: "MADEIRA", titulo: "Madeira" },
  ACORES: { valor: "ACORES", titulo: "Açores" },
};

// Limiar de envio grátis por zona. 0 ou ausente = sem envio grátis.
function chaveEnvioGratis(zona) {
  return `envio.gratis.${zona}.centimos`;
}

const METODOS = {
  LEVANTAMENTO_LOCAL: {
    valor: "LEVANTAMENTO_LOCAL",
    titulo: "Levantamento no local",
    descricao: "Levanta a encomenda no lagar, em Vila Exemplo. Sem custos.",
    exigeMorada: false,
  },
  TRANSPORTADORA: {
    valor: "TRANSPORTADORA",
    titulo: "Entrega por transportadora",
    descricao: "Entrega em morada à sua escolha. O custo depende do peso e do destino.",
    exigeMorada: true,
  },
};

function metodoValido(metodo) {
  return Object.prototype.hasOwnProperty.call(METODOS, metodo);
}

/**
 * Zona de destino a partir do código postal.
 * 9000–9399 Madeira, 9400–9999 Açores, o resto Continente.
 * Um código postal inválido cai em Continente: os portes nunca devem ser a
 * razão pela qual um checkout falha.
 */
function zonaPorCodigoPostal(codigoPostal) {
  const numero = Number(String(codigoPostal || "").replace(/\D/g, "").slice(0, 4));
  if (!numero) return "CONTINENTE";
  if (numero >= 9000 && numero <= 9399) return "MADEIRA";
  if (numero >= 9400 && numero <= 9999) return "ACORES";
  return "CONTINENTE";
}

/** Peso total da encomenda, em gramas, a partir do catálogo. */
function pesoTotalGramas(linhas = []) {
  return linhas.reduce((soma, linha) => {
    const peso = linha.produto?.pesoGramas ?? PESO_OMISSAO_GRAMAS;
    return soma + peso * linha.quantidade;
  }, 0);
}

async function lerConfiguracaoInteira(chave, omissao) {
  const linha = await prisma.configuracao.findUnique({ where: { chave } });
  const valor = Number(linha?.valor);
  return Number.isInteger(valor) && valor >= 0 ? valor : omissao;
}

/** Custo fixo herdado da configuração antiga. Ver carregarEscaloes(). */
async function custoTransportadora() {
  return lerConfiguracaoInteira(CHAVE_CUSTO_TRANSPORTADORA, CUSTO_TRANSPORTADORA_OMISSAO);
}

/**
 * Escalões ativos de uma zona, do mais leve para o mais pesado.
 *
 * Quando não há tabela nenhuma — base de dados nova, ou migrada a meio — cai
 * no valor único da Configuracao antiga. Assim uma instalação por atualizar
 * continua a fechar encomendas em vez de rebentar.
 */
async function carregarEscaloes(zona) {
  const escaloes = await prisma.tarifaEnvio.findMany({
    where: { zona, ativo: true },
    orderBy: { pesoMaximoGramas: "asc" },
  });
  if (escaloes.length > 0) return escaloes;

  return [
    {
      zona,
      pesoMaximoGramas: Number.MAX_SAFE_INTEGER,
      custoCentimos: await custoTransportadora(),
    },
  ];
}

/**
 * Custo de envio em cêntimos.
 *
 * `linhas` são as do carrinho já resolvidas contra o catálogo
 * (ver lib/carrinho.js), com `produto` e `totalCentimos`.
 */
async function calcularCustoEnvio({ metodo, linhas = [], morada = {} }) {
  if (metodo === "LEVANTAMENTO_LOCAL") return 0;
  if (metodo !== "TRANSPORTADORA") {
    throw new Error(`Método de entrega desconhecido: ${metodo}`);
  }

  const zona = zonaPorCodigoPostal(morada.codigoPostal);

  const subtotal = linhas.reduce((soma, linha) => soma + (linha.totalCentimos || 0), 0);
  const limiteGratis = await lerConfiguracaoInteira(chaveEnvioGratis(zona), 0);
  if (limiteGratis > 0 && subtotal >= limiteGratis) return 0;

  const peso = pesoTotalGramas(linhas);
  const escaloes = await carregarEscaloes(zona);

  const escalao = escaloes.find((e) => peso <= e.pesoMaximoGramas);
  if (escalao) return escalao.custoCentimos;

  // Acima do escalão mais alto: o mais alto mais um suplemento por quilo extra.
  const maximo = escaloes[escaloes.length - 1];
  const suplemento = await lerConfiguracaoInteira(CHAVE_SUPLEMENTO_KG, SUPLEMENTO_KG_OMISSAO);
  const quilosExtra = Math.ceil((peso - maximo.pesoMaximoGramas) / 1000);
  return maximo.custoCentimos + quilosExtra * suplemento;
}

/**
 * Métodos disponíveis já com o custo estimado — para desenhar o formulário de
 * checkout sem duplicar regras na vista. É uma estimativa: o valor que conta é
 * o que calcularCustoEnvio() devolve na criação da encomenda.
 */
async function metodosEntrega({ linhas = [], morada = {} } = {}) {
  const custo = await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas, morada });
  return [
    { ...METODOS.LEVANTAMENTO_LOCAL, custoCentimos: 0 },
    { ...METODOS.TRANSPORTADORA, custoCentimos: custo, zona: zonaPorCodigoPostal(morada.codigoPostal) },
  ];
}

module.exports = {
  METODOS,
  ZONAS,
  CHAVE_CUSTO_TRANSPORTADORA,
  CUSTO_TRANSPORTADORA_OMISSAO,
  CHAVE_SUPLEMENTO_KG,
  SUPLEMENTO_KG_OMISSAO,
  PESO_OMISSAO_GRAMAS,
  chaveEnvioGratis,
  zonaPorCodigoPostal,
  pesoTotalGramas,
  metodoValido,
  metodosEntrega,
  calcularCustoEnvio,
  custoTransportadora,
};
