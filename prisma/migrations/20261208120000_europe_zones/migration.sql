-- Europe delivery zones (CTT international parcel zones 1 and 2).
-- Separate from the rates below: Postgres cannot use a new enum value in the
-- transaction that adds it.
ALTER TYPE "ShippingZone" ADD VALUE IF NOT EXISTS 'EUROPE_1';
ALTER TYPE "ShippingZone" ADD VALUE IF NOT EXISTS 'EUROPE_2';
