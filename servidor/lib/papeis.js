"use strict";

// Papéis e as regras que impedem o painel de ficar sem administradores.
//
// As duas regras têm de valer em TODOS os caminhos que mexem no papel ou no
// estado de uma conta: o formulário de edição, a promoção rápida e o apagar.
// Basta esquecer um deles para o buraco voltar a existir.

const prisma = require("./prisma");

const PAPEIS = ["ADMIN", "TRABALHADOR", "CLIENTE"];

/** Número de administradores ativos, opcionalmente excluindo um id. */
async function contarAdminsAtivos(excluirId) {
  return prisma.utilizador.count({
    where: {
      papel: "ADMIN",
      ativo: true,
      ...(excluirId ? { id: { not: excluirId } } : {}),
    },
  });
}

/**
 * Valida uma alteração de papel/estado de conta.
 * Devolve uma mensagem de erro, ou null quando a alteração pode avançar.
 */
async function validarAlteracaoDePapel({ alvo, novoPapel, novoAtivo, autorId }) {
  const continuaAdmin = novoPapel === "ADMIN" && novoAtivo;

  // Um admin não se pode despromover nem desativar a si próprio.
  if (alvo.id === autorId && !continuaAdmin) {
    return "Não pode alterar o seu próprio papel nem desativar a sua conta.";
  }

  // E ninguém pode retirar o último administrador ativo — isso trancaria o
  // painel para toda a gente, sem forma de recuperar pela aplicação.
  const eraAdminAtivo = alvo.papel === "ADMIN" && alvo.ativo;
  if (eraAdminAtivo && !continuaAdmin && (await contarAdminsAtivos(alvo.id)) === 0) {
    return "Esta é a última conta de administrador ativa. Promova outra antes de alterar esta.";
  }

  return null;
}

module.exports = { PAPEIS, contarAdminsAtivos, validarAlteracaoDePapel };
