-- Up to 2 kg, Europe is priced at CTT "Correio Azul Internacional", postal
-- packet (bens e documentos), base prices, Preçário CTT 2026 p. 12: the same
-- price for all of Europe and cheaper than "Encomenda Postal Internacional".
-- Registered international mail no longer takes goods since 1 Jan 2026 (UPU).
-- Only rows still at the price the previous migration set are changed.
INSERT INTO "ShippingRate" ("id", "zone", "maxWeightGrams", "costCents", "updatedAt") VALUES ('ctt2026-europe_1-250g', 'EUROPE_1', 250, 755, NOW()) ON CONFLICT ("zone", "maxWeightGrams") DO NOTHING;
INSERT INTO "ShippingRate" ("id", "zone", "maxWeightGrams", "costCents", "updatedAt") VALUES ('ctt2026-europe_1-500g', 'EUROPE_1', 500, 980, NOW()) ON CONFLICT ("zone", "maxWeightGrams") DO NOTHING;
UPDATE "ShippingRate" SET "costCents" = 1320, "updatedAt" = NOW() WHERE "zone" = 'EUROPE_1' AND "maxWeightGrams" = 1000 AND "costCents" = 3340;
UPDATE "ShippingRate" SET "costCents" = 2120, "updatedAt" = NOW() WHERE "zone" = 'EUROPE_1' AND "maxWeightGrams" = 2000 AND "costCents" = 3720;
INSERT INTO "ShippingRate" ("id", "zone", "maxWeightGrams", "costCents", "updatedAt") VALUES ('ctt2026-europe_2-250g', 'EUROPE_2', 250, 755, NOW()) ON CONFLICT ("zone", "maxWeightGrams") DO NOTHING;
INSERT INTO "ShippingRate" ("id", "zone", "maxWeightGrams", "costCents", "updatedAt") VALUES ('ctt2026-europe_2-500g', 'EUROPE_2', 500, 980, NOW()) ON CONFLICT ("zone", "maxWeightGrams") DO NOTHING;
UPDATE "ShippingRate" SET "costCents" = 1320, "updatedAt" = NOW() WHERE "zone" = 'EUROPE_2' AND "maxWeightGrams" = 1000 AND "costCents" = 3970;
UPDATE "ShippingRate" SET "costCents" = 2120, "updatedAt" = NOW() WHERE "zone" = 'EUROPE_2' AND "maxWeightGrams" = 2000 AND "costCents" = 4500;
