-- Backfill do contador de números de encomenda.
--
-- A migração que introduziu SequenciaEncomenda criou a tabela vazia. Em
-- qualquer base de dados que já tivesse encomendas, o contador arrancava a
-- zero enquanto já existia uma 2026-0001 — e todos os checkouts seguintes
-- falhavam com P2002 sobre `numero`, indefinidamente (o rollback desfaz o
-- incremento, por isso o contador nunca ultrapassa o que já lá está).
--
-- Isto põe o contador de cada ano no maior sequencial já usado nesse ano.
-- MAX(valor, excluded.valor) garante que a migração nunca recua um contador
-- que já esteja correto — correr isto duas vezes é inofensivo.

INSERT INTO "SequenciaEncomenda" ("chave", "valor")
SELECT
  'encomenda-' || substr("numero", 1, 4),
  MAX(CAST(substr("numero", 6) AS INTEGER))
FROM "Encomenda"
WHERE "numero" LIKE '____-%'
GROUP BY substr("numero", 1, 4)
ON CONFLICT ("chave") DO UPDATE SET "valor" = MAX("SequenciaEncomenda"."valor", excluded."valor");
