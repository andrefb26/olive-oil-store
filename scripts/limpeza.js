"use strict";

// Limpeza periódica: retenção de dados (RGPD) e higiene da base de dados.
//
// Correr uma vez por dia. Exemplo de crontab:
//   15 4 * * *  cd /caminho/do/site && NODE_ENV=production node scripts/limpeza.js
//
// Os prazos aqui têm de corresponder ao que está escrito em
// src/paginas/politica-de-privacidade.md.

const prisma = require("../servidor/lib/prisma");

const DIA = 24 * 60 * 60 * 1000;

// Registos de auditoria: 2 anos.
const RETENCAO_AUDITORIA_DIAS = 730;

// Contadores de tentativas de login: não têm razão para durar mais do que a
// janela de bloqueio.
const RETENCAO_TENTATIVAS_DIAS = 7;

async function main() {
  const agora = new Date();

  // Sessões e tokens expirados. Nada os apagava — acumulavam para sempre.
  const sessoes = await prisma.sessao.deleteMany({ where: { expiraEm: { lt: agora } } });
  console.log(`Sessões expiradas apagadas: ${sessoes.count}`);

  const tokens = await prisma.tokenRecuperacao.deleteMany({ where: { expiraEm: { lt: agora } } });
  console.log(`Tokens de recuperação expirados apagados: ${tokens.count}`);

  const auditoria = await prisma.registoAuditoria.deleteMany({
    where: { criadoEm: { lt: new Date(agora - RETENCAO_AUDITORIA_DIAS * DIA) } },
  });
  console.log(`Registos de auditoria antigos apagados: ${auditoria.count}`);

  const tentativas = await prisma.tentativaLogin.deleteMany({
    where: { ultimaFalha: { lt: new Date(agora - RETENCAO_TENTATIVAS_DIAS * DIA) } },
  });
  console.log(`Contadores de tentativas de login apagados: ${tentativas.count}`);

  // Nota deliberada: as encomendas NÃO são apagadas aqui. Têm de ser
  // conservadas 10 anos por imposição fiscal. A anonimização dos dados
  // pessoais depois desse prazo é um passo à parte, a fazer conscientemente.
}

main()
  .catch((erro) => {
    console.error(erro.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
