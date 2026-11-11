"use strict";

// Utilitários partilhados pelos testes.

const request = require("supertest");

const prisma = require("../servidor/lib/prisma");
const { criarApp } = require("../servidor/index");
const { criarHash } = require("../servidor/lib/password");

const app = criarApp();

/**
 * Lê o valor de um cookie assinado a partir do cabeçalho Set-Cookie.
 * O formato do cookie-parser é `s%3A<valor>.<assinatura>`.
 */
function lerCookieAssinado(resposta, nome) {
  const cookies = resposta.headers["set-cookie"] || [];
  const bruto = cookies.find((c) => c.startsWith(`${nome}=`));
  if (!bruto) return null;
  const valor = decodeURIComponent(bruto.split("=")[1].split(";")[0]);
  return valor.startsWith("s:") ? valor.slice(2).split(".")[0] : valor;
}

/** Agente com sessão e token CSRF prontos a usar. */
async function agenteCom(sessao) {
  const agente = request.agent(app);
  const inicial = await agente.get("/entrar");
  const csrf = lerCookieAssinado(inicial, "csrf");

  if (sessao) {
    await agente.post("/entrar").type("form").send({ _csrf: csrf, email: sessao.email, password: sessao.password });
  }

  agente.csrf = csrf;
  return agente;
}

/** Limpa e volta a semear a base de dados de teste. */
async function prepararBaseDeDados() {
  // Ordem das chaves estrangeiras: eventos → pagamentos → faturas →
  // notificações → linhas → encomendas.
  await prisma.eventoWebhook.deleteMany();
  await prisma.pagamento.deleteMany();
  await prisma.fatura.deleteMany();
  await prisma.notificacao.deleteMany();
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
  await prisma.sessao.deleteMany();
  await prisma.tokenRecuperacao.deleteMany();
  await prisma.utilizador.deleteMany();
  await prisma.produto.deleteMany();
  await prisma.configuracao.deleteMany();
  await prisma.tarifaEnvio.deleteMany();
  await prisma.sequenciaEncomenda.deleteMany();
  await prisma.registoAuditoria.deleteMany();
  await prisma.tentativaLogin.deleteMany();

  const passwordHash = await criarHash("password-de-teste");
  const [admin, trabalhador, cliente, outroCliente] = await Promise.all([
    prisma.utilizador.create({ data: { nome: "Admin", email: "admin@teste.pt", papel: "ADMIN", passwordHash } }),
    prisma.utilizador.create({
      data: { nome: "Trabalhador", email: "trabalhador@teste.pt", papel: "TRABALHADOR", passwordHash },
    }),
    prisma.utilizador.create({
      data: {
        nome: "Cliente",
        email: "cliente@teste.pt",
        papel: "CLIENTE",
        passwordHash,
        // E.164, como o checkout o grava. Um telemóvel português é também o
        // que torna o MB WAY elegível nos testes.
        telefone: "+351912345678",
      },
    }),
    prisma.utilizador.create({ data: { nome: "Outro", email: "outro@teste.pt", papel: "CLIENTE", passwordHash } }),
  ]);

  const produto = await prisma.produto.create({
    data: {
      slug: "azeite-teste-500ml",
      nome: "Azeite de Teste",
      volume: "500 ml",
      resumo: "Para os testes.",
      descricao: "Produto usado nos testes automáticos.",
      precoCentimos: 2100,
      pesoGramas: 850,
      imagem: "/assets/img/produto-500ml.svg",
      destaque: true,
      disponivel: true,
    },
  });

  await prisma.configuracao.create({
    data: { chave: "envio.transportadora.custoCentimos", valor: "500" },
  });

  return { admin, trabalhador, cliente, outroCliente, produto };
}

/**
 * Corpo válido de um POST /checkout.
 *
 * Existe para que um teste sobre portes não tenha de saber de consentimentos,
 * e para que acrescentar um campo obrigatório ao checkout não obrigue a
 * reescrever todos os testes — só este objeto.
 */
function dadosCheckout(extra = {}) {
  return {
    nome: "Cliente de Teste",
    email: "cliente@teste.pt",
    emailConfirmacao: "cliente@teste.pt",
    telefone: "912345678",
    metodoEntrega: "LEVANTAMENTO_LOCAL",
    aceitaTermos: "1",
    ...extra,
  };
}

/** Morada completa, para os testes de entrega por transportadora. */
function moradaCheckout(extra = {}) {
  return dadosCheckout({
    metodoEntrega: "TRANSPORTADORA",
    nomeDestinatario: "Cliente de Teste",
    morada: "Rua das Oliveiras, 3",
    codigoPostal: "4000-001",
    localidade: "Localidade Exemplo",
    ...extra,
  });
}

const CREDENCIAIS = {
  admin: { email: "admin@teste.pt", password: "password-de-teste" },
  trabalhador: { email: "trabalhador@teste.pt", password: "password-de-teste" },
  cliente: { email: "cliente@teste.pt", password: "password-de-teste" },
  outroCliente: { email: "outro@teste.pt", password: "password-de-teste" },
};

module.exports = {
  app,
  agenteCom,
  prepararBaseDeDados,
  lerCookieAssinado,
  dadosCheckout,
  moradaCheckout,
  CREDENCIAIS,
  prisma,
};
