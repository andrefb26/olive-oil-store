-- Migração para e-commerce completo:
--   • guest checkout (Encomenda.utilizadorId opcional, contacto próprio)
--   • NIF e morada de faturação independente
--   • consentimentos (termos, newsletter) e link de acesso sem conta
--   • expedição (transportadora, código de rastreio)
--   • stock por produto
--   • pagamentos multi-fornecedor (Stripe + Ifthenpay MB WAY/Multibanco)
--   • faturação e registo de notificações
--
-- Dois passos foram escritos à mão, porque o gerador não os sabe fazer:
--   1. o backfill de Encomenda.email/nome a partir do utilizador (colunas NOT
--      NULL numa tabela com linhas);
--   2. a cópia de EventoStripe para EventoWebhook — são registos de
--      idempotência, e deitá-los fora reabriria a porta a reprocessar eventos
--      antigos que a Stripe reenviasse.

-- CreateTable
CREATE TABLE "EventoWebhook" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fornecedor" TEXT NOT NULL DEFAULT 'STRIPE',
    "tipo" TEXT NOT NULL,
    "pagamentoId" TEXT,
    "processadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventoWebhook_pagamentoId_fkey" FOREIGN KEY ("pagamentoId") REFERENCES "Pagamento" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Migrar o registo de idempotência existente. Todos os eventos já recebidos
-- eram da Stripe, daí o fornecedor literal.
INSERT INTO "EventoWebhook" ("id", "fornecedor", "tipo", "pagamentoId", "processadoEm")
SELECT "id", 'STRIPE', "tipo", "pagamentoId", "processadoEm" FROM "EventoStripe";

-- DropIndex
DROP INDEX "EventoStripe_tipo_idx";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "EventoStripe";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Fatura" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "encomendaId" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL DEFAULT 'LOCAL',
    "tipo" TEXT NOT NULL DEFAULT 'FATURA_RECIBO',
    "estado" TEXT NOT NULL DEFAULT 'PENDENTE',
    "numero" TEXT,
    "externaId" TEXT,
    "urlExterna" TEXT,
    "ficheiro" TEXT,
    "nif" TEXT,
    "nome" TEXT,
    "totalCentimos" INTEGER NOT NULL,
    "falhaMotivo" TEXT,
    "tokenAcessoHash" TEXT,
    "emitidaEm" DATETIME,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL,
    CONSTRAINT "Fatura_encomendaId_fkey" FOREIGN KEY ("encomendaId") REFERENCES "Encomenda" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notificacao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "encomendaId" TEXT,
    "canal" TEXT NOT NULL,
    "evento" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "fornecedor" TEXT,
    "externaId" TEXT,
    "falhaMotivo" TEXT,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Encomenda" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "numero" TEXT NOT NULL,
    "utilizadorId" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'PENDENTE',
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT,
    "metodoEntrega" TEXT NOT NULL,
    "custoEnvioCentimos" INTEGER NOT NULL,
    "subtotalCentimos" INTEGER NOT NULL,
    "totalCentimos" INTEGER NOT NULL,
    "nomeDestinatario" TEXT,
    "morada" TEXT,
    "codigoPostal" TEXT,
    "localidade" TEXT,
    "pais" TEXT DEFAULT 'PT',
    "notas" TEXT,
    "nif" TEXT,
    "faturacaoNome" TEXT,
    "faturacaoMorada" TEXT,
    "faturacaoCodigoPostal" TEXT,
    "faturacaoLocalidade" TEXT,
    "faturacaoPais" TEXT,
    "aceitouTermosEm" DATETIME,
    "termosVersao" TEXT,
    "newsletter" BOOLEAN NOT NULL DEFAULT false,
    "tokenAcessoHash" TEXT,
    "transportadora" TEXT,
    "codigoRastreio" TEXT,
    "expedidaEm" DATETIME,
    "entregueEm" DATETIME,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL,
    CONSTRAINT "Encomenda_utilizadorId_fkey" FOREIGN KEY ("utilizadorId") REFERENCES "Utilizador" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- email e nome são NOT NULL e não existiam: vêm do utilizador dono da
-- encomenda. Antes desta migração toda a encomenda tinha um, por isso o
-- COALESCE só cobre o caso de uma base de dados inconsistente — e mesmo aí
-- prefere-se um valor evidente a uma migração que falha.
INSERT INTO "new_Encomenda" ("atualizadoEm", "codigoPostal", "criadoEm", "custoEnvioCentimos", "email", "estado", "id", "localidade", "metodoEntrega", "morada", "nome", "nomeDestinatario", "notas", "numero", "subtotalCentimos", "telefone", "totalCentimos", "utilizadorId")
SELECT
  e."atualizadoEm", e."codigoPostal", e."criadoEm", e."custoEnvioCentimos",
  COALESCE(u."email", 'desconhecido@lagar.example'),
  e."estado", e."id", e."localidade", e."metodoEntrega", e."morada",
  COALESCE(u."nome", e."nomeDestinatario", 'Cliente'),
  e."nomeDestinatario", e."notas", e."numero", e."subtotalCentimos",
  COALESCE(e."telefone", u."telefone"), e."totalCentimos", e."utilizadorId"
FROM "Encomenda" e
LEFT JOIN "Utilizador" u ON u."id" = e."utilizadorId";
DROP TABLE "Encomenda";
ALTER TABLE "new_Encomenda" RENAME TO "Encomenda";
CREATE UNIQUE INDEX "Encomenda_numero_key" ON "Encomenda"("numero");
CREATE UNIQUE INDEX "Encomenda_tokenAcessoHash_key" ON "Encomenda"("tokenAcessoHash");
CREATE INDEX "Encomenda_utilizadorId_idx" ON "Encomenda"("utilizadorId");
CREATE INDEX "Encomenda_email_idx" ON "Encomenda"("email");
CREATE INDEX "Encomenda_estado_idx" ON "Encomenda"("estado");
CREATE INDEX "Encomenda_criadoEm_idx" ON "Encomenda"("criadoEm");
CREATE TABLE "new_Pagamento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "encomendaId" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL DEFAULT 'STRIPE',
    "metodo" TEXT NOT NULL DEFAULT 'CARTAO',
    "estado" TEXT NOT NULL DEFAULT 'PENDENTE',
    "stripeSessionId" TEXT,
    "stripePaymentIntentId" TEXT,
    "referenciaExterna" TEXT,
    "mbEntidade" TEXT,
    "mbReferencia" TEXT,
    "expiraEm" DATETIME,
    "montanteCentimos" INTEGER NOT NULL,
    "reembolsadoCentimos" INTEGER NOT NULL DEFAULT 0,
    "moeda" TEXT NOT NULL DEFAULT 'eur',
    "metodoResumo" TEXT,
    "falhaMotivo" TEXT,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL,
    "pagoEm" DATETIME,
    CONSTRAINT "Pagamento_encomendaId_fkey" FOREIGN KEY ("encomendaId") REFERENCES "Encomenda" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Pagamento" ("atualizadoEm", "criadoEm", "encomendaId", "estado", "falhaMotivo", "fornecedor", "id", "metodoResumo", "moeda", "montanteCentimos", "pagoEm", "reembolsadoCentimos", "stripePaymentIntentId", "stripeSessionId") SELECT "atualizadoEm", "criadoEm", "encomendaId", "estado", "falhaMotivo", "fornecedor", "id", "metodoResumo", "moeda", "montanteCentimos", "pagoEm", "reembolsadoCentimos", "stripePaymentIntentId", "stripeSessionId" FROM "Pagamento";
DROP TABLE "Pagamento";
ALTER TABLE "new_Pagamento" RENAME TO "Pagamento";
CREATE UNIQUE INDEX "Pagamento_stripeSessionId_key" ON "Pagamento"("stripeSessionId");
CREATE UNIQUE INDEX "Pagamento_stripePaymentIntentId_key" ON "Pagamento"("stripePaymentIntentId");
CREATE UNIQUE INDEX "Pagamento_referenciaExterna_key" ON "Pagamento"("referenciaExterna");
CREATE INDEX "Pagamento_encomendaId_idx" ON "Pagamento"("encomendaId");
CREATE TABLE "new_Produto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "volume" TEXT NOT NULL,
    "resumo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "precoCentimos" INTEGER NOT NULL,
    "pesoGramas" INTEGER NOT NULL DEFAULT 500,
    "imagem" TEXT NOT NULL,
    "alt" TEXT,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "disponivel" BOOLEAN NOT NULL DEFAULT true,
    "gerirStock" BOOLEAN NOT NULL DEFAULT false,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL
);
INSERT INTO "new_Produto" ("alt", "atualizadoEm", "criadoEm", "descricao", "destaque", "disponivel", "id", "imagem", "nome", "pesoGramas", "precoCentimos", "resumo", "slug", "volume") SELECT "alt", "atualizadoEm", "criadoEm", "descricao", "destaque", "disponivel", "id", "imagem", "nome", "pesoGramas", "precoCentimos", "resumo", "slug", "volume" FROM "Produto";
DROP TABLE "Produto";
ALTER TABLE "new_Produto" RENAME TO "Produto";
CREATE UNIQUE INDEX "Produto_slug_key" ON "Produto"("slug");
CREATE TABLE "new_Utilizador" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "papel" TEXT NOT NULL DEFAULT 'CLIENTE',
    "telefone" TEXT,
    "morada" TEXT,
    "codigoPostal" TEXT,
    "localidade" TEXT,
    "nif" TEXT,
    "newsletter" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL
);
INSERT INTO "new_Utilizador" ("ativo", "atualizadoEm", "codigoPostal", "criadoEm", "email", "id", "localidade", "morada", "nome", "papel", "passwordHash", "telefone") SELECT "ativo", "atualizadoEm", "codigoPostal", "criadoEm", "email", "id", "localidade", "morada", "nome", "papel", "passwordHash", "telefone" FROM "Utilizador";
DROP TABLE "Utilizador";
ALTER TABLE "new_Utilizador" RENAME TO "Utilizador";
CREATE UNIQUE INDEX "Utilizador_email_key" ON "Utilizador"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "EventoWebhook_tipo_idx" ON "EventoWebhook"("tipo");

-- CreateIndex
CREATE INDEX "EventoWebhook_fornecedor_idx" ON "EventoWebhook"("fornecedor");

-- CreateIndex
CREATE UNIQUE INDEX "Fatura_externaId_key" ON "Fatura"("externaId");

-- CreateIndex
CREATE UNIQUE INDEX "Fatura_tokenAcessoHash_key" ON "Fatura"("tokenAcessoHash");

-- CreateIndex
CREATE INDEX "Fatura_encomendaId_idx" ON "Fatura"("encomendaId");

-- CreateIndex
CREATE INDEX "Fatura_estado_idx" ON "Fatura"("estado");

-- CreateIndex
CREATE INDEX "Notificacao_criadoEm_idx" ON "Notificacao"("criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "Notificacao_encomendaId_canal_evento_key" ON "Notificacao"("encomendaId", "canal", "evento");
