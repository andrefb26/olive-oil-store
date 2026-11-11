"use strict";

// Cabeçalhos de segurança, cookies e o middleware de HTTPS.

const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { app, agenteCom, prepararBaseDeDados, CREDENCIAIS, prisma } = require("./ajuda");
const request = require("supertest");
const forcarHttps = require("../servidor/middleware/https");

before(prepararBaseDeDados);
after(() => prisma.$disconnect());

describe("cabeçalhos de segurança", () => {
  test("a homepage envia uma CSP restritiva", async () => {
    const resposta = await request(app).get("/");
    const csp = resposta.headers["content-security-policy"];

    assert.ok(csp, "falta o cabeçalho Content-Security-Policy");
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'/);
    // Nada de scripts nem de handlers inline em lado nenhum.
    assert.ok(!csp.includes("'unsafe-inline'"), `CSP permite inline: ${csp}`);
    assert.match(csp, /script-src-attr 'none'/);
  });

  test("o mapa do OpenStreetMap está autorizado em frame-src", async () => {
    const resposta = await request(app).get("/");
    assert.match(resposta.headers["content-security-policy"], /frame-src [^;]*openstreetmap\.org/);
  });

  test("outros cabeçalhos do helmet estão presentes", async () => {
    const resposta = await request(app).get("/");
    assert.equal(resposta.headers["x-content-type-options"], "nosniff");
    assert.ok(resposta.headers["referrer-policy"]);
    assert.equal(resposta.headers["x-frame-options"], "SAMEORIGIN");
  });

  test("fora de produção não se envia HSTS", async () => {
    // Fixaria localhost como HTTPS no browser e estragaria outros projetos.
    const resposta = await request(app).get("/");
    assert.equal(resposta.headers["strict-transport-security"], undefined);
  });
});

describe("cookies", () => {
  test("o cookie de sessão é httpOnly, assinado e SameSite=Lax", async () => {
    const agente = request.agent(app);
    const inicial = await agente.get("/entrar");
    const csrf = inicial.headers["set-cookie"]
      .find((c) => c.startsWith("csrf="))
      .split("=")[1]
      .split(";")[0];

    const resposta = await agente
      .post("/entrar")
      .type("form")
      .send({ _csrf: decodeURIComponent(csrf).slice(2).split(".")[0], ...CREDENCIAIS.cliente });

    // O login limpa a sessão anónima antes de criar a autenticada, por isso há
    // dois Set-Cookie com este nome — o que conta é o último.
    const sessao = (resposta.headers["set-cookie"] || []).filter((c) => c.startsWith("sessao=")).pop();
    assert.ok(sessao, "o login não definiu o cookie de sessão");
    assert.match(sessao, /HttpOnly/i);
    assert.match(sessao, /SameSite=Lax/i);
    assert.match(sessao, /Path=\//);
    assert.ok(sessao.includes("s%3A"), "o cookie de sessão devia ser assinado");
  });

  test("o cookie CSRF é httpOnly", async () => {
    const resposta = await request(app).get("/entrar");
    const csrf = resposta.headers["set-cookie"].find((c) => c.startsWith("csrf="));
    assert.match(csrf, /HttpOnly/i);
  });
});

describe("middleware de HTTPS", () => {
  // O config é um singleton em cache e o helmet fica ligado no criarApp(),
  // por isso o comportamento de produção testa-se como unidade pura.
  function respostaFalsa() {
    return {
      estado: null,
      destino: null,
      tipo: null,
      corpo: null,
      status(codigo) {
        this.estado = codigo;
        return this;
      },
      type(valor) {
        this.tipo = valor;
        return this;
      },
      send(corpo) {
        this.corpo = corpo;
        return this;
      },
      redirect(codigo, destino) {
        this.estado = codigo;
        this.destino = destino;
        return this;
      },
    };
  }

  test("em teste não interfere com nada", () => {
    let seguinte = false;
    forcarHttps({ secure: false, method: "GET" }, respostaFalsa(), () => {
      seguinte = true;
    });
    assert.equal(seguinte, true);
  });

  // O config é um objeto simples e o middleware lê-o a cada pedido, por isso
  // basta ligar a flag e repô-la no fim.
  function comHttpsForcado(corpo) {
    const config = require("../servidor/config");
    const antes = config.forcarHttps;
    config.forcarHttps = true;
    try {
      corpo();
    } finally {
      config.forcarHttps = antes;
    }
  }

  test("um pedido já seguro passa", () => {
    let seguinte = false;
    comHttpsForcado(() => {
      forcarHttps({ secure: true, method: "GET" }, respostaFalsa(), () => {
        seguinte = true;
      });
    });
    assert.equal(seguinte, true);
  });

  test("um GET em HTTP é redirecionado com 308", () => {
    const res = respostaFalsa();
    comHttpsForcado(() =>
      forcarHttps(
        { secure: false, method: "GET", headers: { host: "lagar.example" }, originalUrl: "/comprar/" },
        res,
        () => assert.fail("não devia continuar")
      )
    );

    assert.equal(res.estado, 308);
    assert.equal(res.destino, "https://lagar.example/comprar/");
  });

  test("um POST em HTTP é recusado, não redirecionado", () => {
    // O corpo já viajou em claro; um redirect só disfarçaria isso.
    const res = respostaFalsa();
    comHttpsForcado(() =>
      forcarHttps(
        { secure: false, method: "POST", headers: { host: "lagar.example" }, originalUrl: "/entrar" },
        res,
        () => assert.fail("não devia continuar")
      )
    );

    assert.equal(res.estado, 403);
    assert.equal(res.destino, null);
  });
});
