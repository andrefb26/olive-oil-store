"use strict";

// Envio de email isolado num único sítio.
//
// Com SMTP_HOST configurado usa nodemailer; sem ele escreve na consola. Em
// produção o SMTP é obrigatório: sem transporte, a recuperação de password
// fica silenciosamente partida.

const config = require("../config");

let transporte = null;

function obterTransporte() {
  if (transporte || !config.smtp.host) return transporte;

  const nodemailer = require("nodemailer");
  transporte = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.porta,
    // 465 é TLS implícito; as outras portas usam STARTTLS.
    secure: config.smtp.porta === 465,
    auth: config.smtp.utilizador ? { user: config.smtp.utilizador, pass: config.smtp.password } : undefined,
  });
  return transporte;
}

async function enviarEmail({ para, assunto, texto, html }) {
  const smtp = obterTransporte();

  if (!smtp) {
    if (config.producao) {
      throw new Error("SMTP_HOST não está definido. Configure o transporte de email antes de ir para produção.");
    }

    console.log("\n--- EMAIL (desenvolvimento) -------------------------------");
    console.log(`Para:    ${para}`);
    console.log(`Assunto: ${assunto}`);
    console.log(texto);
    console.log("-----------------------------------------------------------\n");
    return;
  }

  await smtp.sendMail({ from: config.smtp.remetente, to: para, subject: assunto, text: texto, html });
}

module.exports = { enviarEmail };
