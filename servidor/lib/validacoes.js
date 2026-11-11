"use strict";

// Validações de dados portugueses reutilizadas pelo checkout, pelo perfil e
// pela faturação.
//
// Todas seguem a mesma regra: normalizam primeiro, validam depois, e devolvem
// o valor canónico. Guardar "912 345 678" numa linha e "+351912345678" noutra
// é o que faz um gateway de SMS recusar metade das mensagens.

const { z } = require("zod");

// --- Telefone ---------------------------------------------------------------

// Indicativos aceites sem prefixo explícito. Portugal por omissão porque é o
// mercado da loja; um número estrangeiro tem de trazer o seu "+".
const INDICATIVO_OMISSAO = "351";

/**
 * Normaliza para E.164 (+351912345678).
 *
 * É este o formato que os gateways de SMS/WhatsApp exigem — e guardar já
 * normalizado evita ter de adivinhar o país no momento do envio, quando já
 * não há utilizador nenhum para perguntar.
 *
 * Devolve null quando não é reconhecível como número de telefone.
 */
function normalizarTelefone(valor) {
  const bruto = String(valor || "").trim();
  if (!bruto) return null;

  // "00" é o prefixo internacional europeu; equivale a "+".
  let digitos = bruto.replace(/[\s.\-()/]/g, "");
  if (digitos.startsWith("00")) digitos = `+${digitos.slice(2)}`;

  const internacional = digitos.startsWith("+");
  digitos = digitos.replace(/\D/g, "");
  if (!digitos) return null;

  if (internacional) {
    // E.164: no máximo 15 dígitos, indicativo incluído.
    return digitos.length >= 8 && digitos.length <= 15 ? `+${digitos}` : null;
  }

  // Sem "+": só se aceita um número nacional português com 9 dígitos,
  // começado por 2 (fixo) ou 9 (móvel). Qualquer outra coisa é ambígua e é
  // melhor recusar do que enviar um SMS para o país errado.
  if (/^351\d{9}$/.test(digitos)) return `+${digitos}`;
  if (/^[29]\d{8}$/.test(digitos)) return `+${INDICATIVO_OMISSAO}${digitos}`;
  return null;
}

/** É um telemóvel português? Só estes recebem MB WAY. */
function eTelemovelPortugues(telefoneE164) {
  return /^\+3519[1236]\d{7}$/.test(String(telefoneE164 || ""));
}

/** "+351912345678" -> "912 345 678" (ou o E.164 quando não é português). */
function formatarTelefone(telefoneE164) {
  const valor = String(telefoneE164 || "");
  const nacional = valor.match(/^\+351(\d{3})(\d{3})(\d{3})$/);
  return nacional ? `${nacional[1]} ${nacional[2]} ${nacional[3]}` : valor;
}

// --- NIF --------------------------------------------------------------------

// Primeiro dígito válido de um NIF português. 3 e 7 abrem vários subtipos, daí
// a lista de prefixos de dois dígitos em vez de um único algarismo.
const PREFIXOS_NIF = ["1", "2", "3", "45", "5", "6", "70", "71", "72", "74", "75", "77", "78", "79", "8", "90", "91", "98", "99"];

/**
 * Valida um NIF português pelo dígito de controlo (módulo 11).
 *
 * Vale a pena validar em vez de aceitar nove dígitos quaisquer: um NIF
 * inválido só é descoberto quando o software de faturação recusa o documento
 * — ou seja, depois de o cliente já ter pago.
 */
function validarNif(valor) {
  const nif = String(valor || "").replace(/\D/g, "");
  if (!/^\d{9}$/.test(nif)) return false;
  if (!PREFIXOS_NIF.some((prefixo) => nif.startsWith(prefixo))) return false;

  const soma = nif
    .slice(0, 8)
    .split("")
    .reduce((total, digito, indice) => total + Number(digito) * (9 - indice), 0);

  const resto = soma % 11;
  // Resto 0 ou 1 significa dígito de controlo 0 — não 11 nem 10.
  const controlo = resto < 2 ? 0 : 11 - resto;
  return controlo === Number(nif[8]);
}

function normalizarNif(valor) {
  const nif = String(valor || "").replace(/\D/g, "");
  return nif || null;
}

// --- Código postal ----------------------------------------------------------

/** Normaliza para "4000-001". Devolve null se não for um código postal PT. */
function normalizarCodigoPostal(valor) {
  const digitos = String(valor || "").replace(/\D/g, "");
  if (digitos.length !== 7) return null;
  return `${digitos.slice(0, 4)}-${digitos.slice(4)}`;
}

// --- Email ------------------------------------------------------------------

/** Minúsculas e sem espaços. Comparar emails sem isto gera duplicados. */
function normalizarEmail(valor) {
  return String(valor || "").trim().toLowerCase();
}

// Domínios mais usados em Portugal, para apanhar gralhas de escrita.
const DOMINIOS_COMUNS = [
  "gmail.com", "hotmail.com", "outlook.com", "outlook.pt", "live.com",
  "sapo.pt", "mail.pt", "iol.pt", "clix.pt", "yahoo.com", "icloud.com", "me.com",
];

/** Distância de edição, com corte: acima do limite não interessa o valor exato. */
function distancia(a, b, limite = 2) {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;

  let anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const atual = [i];
    for (let j = 1; j <= b.length; j += 1) {
      atual[j] = Math.min(
        anterior[j] + 1,
        atual[j - 1] + 1,
        anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    anterior = atual;
  }
  return anterior[b.length];
}

/**
 * Sugere a correção de uma gralha no domínio ("gmial.com" -> "gmail.com").
 *
 * Devolve null quando não há sugestão. É só uma ajuda ao utilizador — nunca
 * corrige o email por ele, porque enviar a confirmação de uma compra para um
 * endereço que o cliente não escreveu é pior do que pedir para confirmar.
 */
function sugerirDominio(email) {
  const dominio = normalizarEmail(email).split("@")[1];
  if (!dominio || DOMINIOS_COMUNS.includes(dominio)) return null;

  const candidato = DOMINIOS_COMUNS.find((comum) => distancia(dominio, comum) <= 2);
  return candidato ? `${normalizarEmail(email).split("@")[0]}@${candidato}` : null;
}

// --- Esquemas zod reutilizáveis ---------------------------------------------

/** Email normalizado. */
const emailZod = z
  .string()
  .trim()
  .min(1, "Indique o seu email.")
  .max(200)
  .transform(normalizarEmail)
  .refine((valor) => z.string().email().safeParse(valor).success, "Email inválido.");

/** Telefone obrigatório, guardado em E.164. */
const telefoneZod = z
  .string()
  .trim()
  .min(1, "Indique um número de telemóvel.")
  .max(40)
  .transform(normalizarTelefone)
  .refine((valor) => valor !== null, "Número de telefone inválido. Use 9 dígitos ou +351…");

/** NIF opcional: vazio passa como null, preenchido tem de ser válido. */
const nifZod = z
  .string()
  .trim()
  .max(20)
  .optional()
  .transform((valor) => normalizarNif(valor))
  .refine((valor) => valor === null || validarNif(valor), "NIF inválido.");

/** Código postal português, obrigatório. */
const codigoPostalZod = z
  .string()
  .trim()
  .min(1, "Indique o código postal.")
  .max(20)
  .transform(normalizarCodigoPostal)
  .refine((valor) => valor !== null, "Código postal inválido. Use o formato 1234-567.");

module.exports = {
  normalizarTelefone,
  eTelemovelPortugues,
  formatarTelefone,
  validarNif,
  normalizarNif,
  normalizarCodigoPostal,
  normalizarEmail,
  sugerirDominio,
  emailZod,
  telefoneZod,
  nifZod,
  codigoPostalZod,
};
