"use strict";

// Validações de dados portugueses e preço por unidade de medida.
// Sem base de dados: são funções puras.

const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const v = require("../servidor/lib/validacoes");
const { precoPorLitro, volumeEmLitros } = require("../servidor/lib/precos");
const { urlRastreio, valida } = require("../servidor/lib/transportadoras");

describe("telefone", () => {
  test("normaliza números portugueses para E.164", () => {
    // Tudo isto é a mesma pessoa. Guardar formatos diferentes é o que faz um
    // gateway de SMS recusar metade das mensagens.
    for (const entrada of ["912345678", "912 345 678", "912-345-678", "+351912345678", "00351912345678", "351912345678"]) {
      assert.equal(v.normalizarTelefone(entrada), "+351912345678", entrada);
    }
  });

  test("aceita fixos portugueses e números estrangeiros com indicativo", () => {
    assert.equal(v.normalizarTelefone("258912345"), "+351258912345");
    assert.equal(v.normalizarTelefone("+34600123456"), "+34600123456");
  });

  test("recusa o que não é reconhecível", () => {
    // Um número nacional ambíguo é recusado em vez de adivinhado: enviar um
    // SMS para o país errado é pior do que pedir para corrigir.
    for (const entrada of ["", "12345", "abc", "123456789", "+1"]) {
      assert.equal(v.normalizarTelefone(entrada), null, entrada);
    }
  });

  test("distingue telemóvel de fixo — só o telemóvel tem MB WAY", () => {
    assert.equal(v.eTelemovelPortugues("+351912345678"), true);
    assert.equal(v.eTelemovelPortugues("+351258912345"), false);
    assert.equal(v.eTelemovelPortugues("+34600123456"), false);
  });

  test("formata para leitura humana", () => {
    assert.equal(v.formatarTelefone("+351912345678"), "912 345 678");
    // Estrangeiro fica em E.164: não se inventa um formato nacional alheio.
    assert.equal(v.formatarTelefone("+34600123456"), "+34600123456");
  });
});

describe("NIF", () => {
  test("aceita NIF com dígito de controlo válido", () => {
    assert.equal(v.validarNif("501442600"), true);
    assert.equal(v.validarNif("123456789"), true);
  });

  test("recusa dígito de controlo errado", () => {
    // Um NIF inválido só seria descoberto quando o software de faturação
    // recusasse o documento — ou seja, depois de o cliente já ter pago.
    assert.equal(v.validarNif("501442601"), false);
    assert.equal(v.validarNif("999999999"), false);
  });

  test("recusa formatos impossíveis", () => {
    for (const entrada of ["", "12345678", "1234567890", "abcdefghi", "000000000"]) {
      assert.equal(v.validarNif(entrada), false, entrada);
    }
  });
});

describe("código postal", () => {
  test("normaliza para 0000-000", () => {
    assert.equal(v.normalizarCodigoPostal("4000001"), "4000-001");
    assert.equal(v.normalizarCodigoPostal("4000-001"), "4000-001");
    assert.equal(v.normalizarCodigoPostal(" 4000 001 "), "4000-001");
  });

  test("recusa o que não tem sete dígitos", () => {
    assert.equal(v.normalizarCodigoPostal("4000"), null);
    assert.equal(v.normalizarCodigoPostal("40000011"), null);
  });
});

describe("email", () => {
  test("normaliza para minúsculas", () => {
    assert.equal(v.normalizarEmail("  Joao@Exemplo.PT "), "joao@exemplo.pt");
  });

  test("sugere correção de gralhas no domínio", () => {
    assert.equal(v.sugerirDominio("joao@gmial.com"), "joao@gmail.com");
    assert.equal(v.sugerirDominio("joao@hotmial.com"), "joao@hotmail.com");
  });

  test("não sugere nada para domínios legítimos", () => {
    // Não pode inventar correções para o domínio de uma empresa.
    assert.equal(v.sugerirDominio("joao@gmail.com"), null);
    assert.equal(v.sugerirDominio("geral@lagar.example"), null);
  });
});

describe("preço por litro (obrigação UE)", () => {
  // O Intl usa espaço não-quebrável antes do "€"; comparar com um espaço
  // normal falharia por uma diferença invisível.
  const normalizar = (valor) => String(valor).replace(/\s/g, " ");

  test("calcula a partir do texto do volume", () => {
    assert.equal(normalizar(precoPorLitro({ volume: "500 ml", precoCentimos: 2100 })), "42,00 €/L");
    assert.equal(normalizar(precoPorLitro({ volume: "250 ml", precoCentimos: 1250 })), "50,00 €/L");
    assert.equal(normalizar(precoPorLitro({ volume: "750 ml", precoCentimos: 2950 })), "39,33 €/L");
  });

  test("aceita várias formas de escrever o volume", () => {
    assert.equal(volumeEmLitros("0,75 L"), 0.75);
    assert.equal(volumeEmLitros("75 cl"), 0.75);
    assert.equal(volumeEmLitros("1 litro"), 1);
  });

  test("devolve null quando o volume não é interpretável", () => {
    // Mais vale não mostrar o preço por litro do que mostrar um errado — que
    // seria uma infração em vez de um cumprimento.
    assert.equal(precoPorLitro({ volume: "garrafa", precoCentimos: 2100 }), null);
    assert.equal(precoPorLitro({ volume: "", precoCentimos: 2100 }), null);
  });
});

describe("transportadoras", () => {
  test("gera o link de rastreio da transportadora", () => {
    assert.match(urlRastreio("CTT", "DW123456789PT"), /^https:\/\/appserver\.ctt\.pt\/.*DW123456789PT/);
    assert.match(urlRastreio("DPD", "05123456789"), /^https:\/\/tracking\.dpd\.de\/.*05123456789/);
  });

  test("escapa o código no URL", () => {
    // O código vem de um campo de texto do painel.
    assert.ok(!urlRastreio("CTT", "a b&c=d").includes(" "));
    assert.ok(!urlRastreio("CTT", "a b&c=d").includes("&c="));
  });

  test("sem seguimento público devolve null, sem rebentar", () => {
    assert.equal(urlRastreio("OUTRA", "X1"), null);
    assert.equal(urlRastreio("CTT", ""), null);
    assert.equal(urlRastreio(null, "X1"), null);
    assert.equal(urlRastreio("INVENTADA", "X1"), null);
  });

  test("só aceita transportadoras conhecidas", () => {
    assert.equal(valida("CTT"), true);
    assert.equal(valida("INVENTADA"), false);
  });
});
