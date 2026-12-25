-- Statutory tax and fee rules applied on a property sale, with the legal
-- citation printed beside each line on a cost sheet.
--
-- Rates live in the database rather than in code because Ethiopian rates move:
-- VAT was replaced wholesale by Proclamation No. 1341/2024 and income tax
-- amended by No. 1395/2025, and city-level transfer charges differ between
-- administrations. A rate change should be a settings edit, not a deploy.
--
-- Additive: creates one new table, touches no existing column or row.

CREATE TABLE "TaxRule" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "labelAm" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'PERCENTAGE',
    "rate" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "scope" TEXT NOT NULL DEFAULT 'ALL',
    "borneBy" TEXT NOT NULL DEFAULT 'BUYER',
    "legalBasis" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxRule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TaxRule_code_key" ON "TaxRule"("code");
CREATE INDEX "TaxRule_isActive_scope_idx" ON "TaxRule"("isActive", "scope");
CREATE INDEX "TaxRule_sortOrder_idx" ON "TaxRule"("sortOrder");

-- Seed the Ethiopian statutory defaults. Every rate below is sourced; the one
-- that is not independently verifiable is seeded at 0 and marked unconfirmed so
-- it prints on the sheet as awaiting confirmation rather than silently guessing.
INSERT INTO "TaxRule"
  ("id", "code", "label", "labelAm", "kind", "rate", "scope", "borneBy",
   "legalBasis", "effectiveFrom", "isActive", "isConfirmed", "sortOrder",
   "createdAt", "updatedAt")
VALUES
  -- Residential sales are an exempt supply. "Sale" includes the grant or
  -- transfer of a long-term lease over the premises.
  (gen_random_uuid(), 'VAT_RESIDENTIAL',
   'VAT — residential premises (exempt)', 'ተጨማሪ እሴት ታክስ — የመኖሪያ ቤት (ነፃ)',
   'EXEMPT', 0, 'RESIDENTIAL', 'BUYER',
   'VAT Proclamation No. 1341/2024, Art. 10 and Schedule 2',
   '2024-08-21', true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

  -- The standard rate still applies to commercial units.
  (gen_random_uuid(), 'VAT_COMMERCIAL',
   'VAT (15%)', 'ተጨማሪ እሴት ታክስ (15%)',
   'PERCENTAGE', 15, 'COMMERCIAL', 'BUYER',
   'VAT Proclamation No. 1341/2024',
   '2024-08-21', true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

  -- 2% on registration of title to a property.
  (gen_random_uuid(), 'STAMP_DUTY_TITLE',
   'Stamp duty — registration of title (2%)', 'የቴምብር ቀረጥ — የባለቤትነት ምዝገባ (2%)',
   'PERCENTAGE', 2, 'ALL', 'BUYER',
   'Stamp Duty Proclamation No. 110/1998',
   '1998-01-01', true, true, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

  -- City-level land administration service charge. Reported at ~4% residential
  -- and ~19% commercial for Addis Ababa, but only from secondary commentary and
  -- it varies by city administration. Seeded at 0 and unconfirmed: finance must
  -- set the rate for their city before it contributes to any total.
  (gen_random_uuid(), 'CITY_TRANSFER_CHARGE',
   'City transfer & registration service charge', 'የከተማ አስተዳደር የዝውውር እና ምዝገባ ክፍያ',
   'PERCENTAGE', 0, 'ALL', 'BUYER',
   'City administration land administration tariff — rate not yet confirmed',
   CURRENT_TIMESTAMP, true, false, 40, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

  -- Borne by the seller by statute. Commonly shifted to the buyer by contract;
  -- flip borneBy once the standard contract position is settled.
  (gen_random_uuid(), 'CAPITAL_GAINS_DISPOSAL',
   'Gain on disposal of immovable property (15%)', 'የካፒታል ትርፍ ታክስ (15%)',
   'PERCENTAGE', 15, 'ALL', 'SELLER',
   'Income Tax (Amendment) Proclamation No. 1395/2025',
   '2025-07-17', true, true, 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
