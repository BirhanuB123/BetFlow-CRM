/**
 * Shared deal types used by both apps/api and apps/web.
 * Extracted from apps/api/src/crm/deals/deals.types.ts.
 */

// ─── Input Types (API) ─────────────────────────────────────────────────────────

export type CreateDealInput = {
  name: string;
  value: number | string;
  stageId: string;
  customerId: string;
  accountId?: string | null;
  unitId?: string | null;
};

export type UpdateDealInput = {
  name?: string;
  value?: number | string;
  stageId?: string;
  customerId?: string;
  accountId?: string | null;
  unitId?: string | null;
};

export type MoveDealStageInput = {
  stageId: string;
};

// ─── Display Types (UI) ───────────────────────────────────────────────────────

export type DealStage = {
  id: string;
  name: string;
  order: number;
  probability: number;
};

export type DealCustomer = {
  id: string;
  firstName: string;
  lastName: string;
};

export type DealUnit = {
  id: string;
  unitNumber: string;
  type: string;
};

export type DealAccount = {
  id: string;
  name: string;
};

/**
 * A deal exactly as `GET /deals` returns it. Mirrors the scalar columns on the
 * Prisma `Deal` model plus the `dealInclude` relations in deals.service.ts.
 * The model has no owner, probability, or property field — probability lives on
 * `stage`, and the linked inventory is `unit`.
 */
export type ApiDeal = {
  id: string;
  name: string;
  value: string;
  stageId: string;
  customerId: string;
  accountId: string | null;
  unitId: string | null;
  createdAt: string;
  stage: DealStage;
  customer: DealCustomer;
  account?: DealAccount | null;
  unit?: DealUnit | null;
  /**
   * When the deal entered its current stage, derived from the most recent
   * `deal.stage_changed` audit entry and falling back to creation time for a
   * deal that has never moved.
   */
  stageEnteredAt?: string;
  /** Whole days the deal has sat in its current stage. */
  daysInStage?: number;
  /** True once daysInStage passes the staleness threshold for the pipeline. */
  isStale?: boolean;
};

/** Days in one stage after which a deal is flagged as going cold. */
export const STALE_DEAL_DAYS = 14;

export type NewDeal = {
  name: string;
  value: string;
  customerId: string;
  stageId: string;
  unitId?: string;
};


// ─── Revenue Forecasting Types ────────────────────────────────────────────────

export * from "./forecasting.types.js";

