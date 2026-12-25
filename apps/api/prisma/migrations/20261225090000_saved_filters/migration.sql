-- Server-side storage for user-saved list views over leads and customers.
-- Built-in smart lists (New and uncontacted, No contact in 7 days, Visit done
-- with no follow-up, Hot deals) are defined in code and need no table; this
-- holds only the filter sets a user chose to keep.
--
-- Additive: creates one new table, touches no existing column or row.

CREATE TABLE "SavedFilter" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "criteria" JSONB NOT NULL,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedFilter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedFilter_userId_entityType_name_key"
    ON "SavedFilter"("userId", "entityType", "name");

CREATE INDEX "SavedFilter_userId_entityType_idx"
    ON "SavedFilter"("userId", "entityType");

CREATE INDEX "SavedFilter_entityType_isShared_idx"
    ON "SavedFilter"("entityType", "isShared");

ALTER TABLE "SavedFilter"
    ADD CONSTRAINT "SavedFilter_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
