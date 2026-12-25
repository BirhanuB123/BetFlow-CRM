-- Widen money columns from numeric(10,2) (max 99,999,999.99) to numeric(14,2).
-- ETB unit prices and deal values routinely exceed 100M for villas, commercial
-- floors, and multi-unit deals, which would fail to insert at the old precision.
--
-- Additive and non-destructive: PostgreSQL 12+ widens numeric precision at an
-- unchanged scale without rewriting the table, and every existing value remains
-- representable in the wider type.

ALTER TABLE "Unit"
ALTER COLUMN "price" TYPE DECIMAL(14, 2);

ALTER TABLE "Deal"
ALTER COLUMN "value" TYPE DECIMAL(14, 2);

ALTER TABLE "Campaign"
ALTER COLUMN "budget" TYPE DECIMAL(14, 2);

ALTER TABLE "Campaign"
ALTER COLUMN "cost" TYPE DECIMAL(14, 2);
