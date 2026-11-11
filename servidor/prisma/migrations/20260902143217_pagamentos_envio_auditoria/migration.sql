-- CreateTable
CREATE TABLE "Pagamento" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "encomendaId" TEXT NOT NULL,
    "fornecedor" TEXT NOT NULL DEFAULT 'STRIPE',
    "estado" TEXT NOT NULL DEFAULT 'PENDENTE',
    "stripeSessionId" TEXT,
    "stripePaymentIntentId" TEXT,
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

-- CreateTable
CREATE TABLE "EventoStripe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tipo" TEXT NOT NULL,
    "pagamentoId" TEXT,
    "processadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventoStripe_pagamentoId_fkey" FOREIGN KEY ("pagamentoId") REFERENCES "Pagamento" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TarifaEnvio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "zona" TEXT NOT NULL,
    "pesoMaximoGramas" INTEGER NOT NULL,
    "custoCentimos" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RegistoAuditoria" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "autorId" TEXT,
    "autorNome" TEXT,
    "acao" TEXT NOT NULL,
    "alvoTipo" TEXT,
    "alvoId" TEXT,
    "detalhes" TEXT,
    "ip" TEXT,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SequenciaEncomenda" (
    "chave" TEXT NOT NULL PRIMARY KEY,
    "valor" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "TentativaLogin" (
    "email" TEXT NOT NULL PRIMARY KEY,
    "falhas" INTEGER NOT NULL DEFAULT 0,
    "ultimaFalha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bloqueadoAte" DATETIME
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL
);
INSERT INTO "new_Produto" ("alt", "atualizadoEm", "criadoEm", "descricao", "destaque", "disponivel", "id", "imagem", "nome", "precoCentimos", "resumo", "slug", "volume") SELECT "alt", "atualizadoEm", "criadoEm", "descricao", "destaque", "disponivel", "id", "imagem", "nome", "precoCentimos", "resumo", "slug", "volume" FROM "Produto";
DROP TABLE "Produto";
ALTER TABLE "new_Produto" RENAME TO "Produto";
CREATE UNIQUE INDEX "Produto_slug_key" ON "Produto"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Pagamento_stripeSessionId_key" ON "Pagamento"("stripeSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "Pagamento_stripePaymentIntentId_key" ON "Pagamento"("stripePaymentIntentId");

-- CreateIndex
CREATE INDEX "Pagamento_encomendaId_idx" ON "Pagamento"("encomendaId");

-- CreateIndex
CREATE INDEX "EventoStripe_tipo_idx" ON "EventoStripe"("tipo");

-- CreateIndex
CREATE INDEX "TarifaEnvio_zona_idx" ON "TarifaEnvio"("zona");

-- CreateIndex
CREATE UNIQUE INDEX "TarifaEnvio_zona_pesoMaximoGramas_key" ON "TarifaEnvio"("zona", "pesoMaximoGramas");

-- CreateIndex
CREATE INDEX "RegistoAuditoria_criadoEm_idx" ON "RegistoAuditoria"("criadoEm");

-- CreateIndex
CREATE INDEX "RegistoAuditoria_acao_idx" ON "RegistoAuditoria"("acao");
