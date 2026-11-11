"use strict";

// Registo do que a equipa faz no painel.
//
// É isto que torna respondível "quem reembolsou 400 €?" ou "quem promoveu esta
// conta a administrador?". Guarda o nome do autor por cópia, para o registo
// continuar legível depois de a conta ser apagada.
//
// Nunca guardar aqui dados sensíveis: nada de passwords, de tokens, de corpos
// de webhook ou de dados de pagamento além do montante.

const prisma = require("./prisma");

/**
 * @param {object} req      pedido em curso (para o autor e o IP)
 * @param {string} acao     ex.: "UTILIZADOR_PAPEL", "ENCOMENDA_ESTADO"
 * @param {string?} alvoId  identificador da entidade afetada
 * @param {object?} detalhes objeto pequeno, serializado em JSON
 */
async function registarAuditoria(req, acao, alvoId = null, detalhes = null) {
  try {
    await prisma.registoAuditoria.create({
      data: {
        autorId: req.utilizador?.id || null,
        autorNome: req.utilizador?.nome || null,
        acao,
        alvoId,
        detalhes: detalhes ? JSON.stringify(detalhes) : null,
        ip: req.ip || null,
      },
    });
  } catch (erro) {
    // Falhar a auditoria não pode desfazer a operação que já aconteceu, nem
    // devolver um erro ao utilizador. Regista-se e segue.
    console.error("Falha ao registar auditoria:", erro.message);
  }
}

module.exports = { registarAuditoria };
