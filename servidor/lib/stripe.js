"use strict";

// Cliente Stripe partilhado.
//
// Devolve null quando não há chave configurada — é isso que permite correr o
// site e os testes sem conta Stripe. Quem o usa tem de verificar
// `config.stripeAtivo` antes.
//
// Regra que não muda: usamos o Checkout alojado, com redirecionamento completo
// para checkout.stripe.com. Nenhum campo de cartão é alguma vez renderizado
// por esta aplicação — é isso que mantém o âmbito PCI-DSS em SAQ-A. Passar a
// Elements ou a Checkout incorporado empurra o âmbito para SAQ-A-EP.

const Stripe = require("stripe");
const config = require("../config");

let cliente = null;

if (config.stripe.chaveSecreta) {
  cliente = new Stripe(config.stripe.chaveSecreta, {
    // Repete pedidos de rede falhados; combinado com a chave de idempotência,
    // não duplica cobranças.
    maxNetworkRetries: 2,
  });
}

module.exports = cliente;
