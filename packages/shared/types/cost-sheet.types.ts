/**
 * Cost sheet, statutory tax/fee rules, and unit matching.
 *
 * Rates are DATA, not constants. Ethiopian rates move — VAT was replaced by
 * Proclamation No. 1341/2024 and income tax amended by No. 1395/2025 — so every
 * rule carries its own legal citation and effective date and is editable by
 * finance staff rather than compiled in.
 */

// ─── Tax and fee rules ────────────────────────────────────────────────────────

/** How a rule turns a base amount into a charge. */
export const TAX_RULE_KINDS = ["PERCENTAGE", "FIXED", "EXEMPT"] as const;
export type TaxRuleKind = (typeof TAX_RULE_KINDS)[number];

/** Which kind of unit a rule applies to. */
export const TAX_RULE_SCOPES = ["RESIDENTIAL", "COMMERCIAL", "ALL"] as const;
export type TaxRuleScope = (typeof TAX_RULE_SCOPES)[number];

/** Who the charge falls on. Only BUYER lines total into the buyer's figure. */
export const TAX_RULE_BEARERS = ["BUYER", "SELLER"] as const;
export type TaxRuleBearer = (typeof TAX_RULE_BEARERS)[number];

export type TaxRule = {
  id: string;
  code: string;
  label: string;
  /** Amharic label, shown when the sheet is issued in Amharic. */
  labelAm: string | null;
  kind: TaxRuleKind;
  /** Percent (e.g. 2 for 2%) for PERCENTAGE; an ETB amount for FIXED. */
  rate: string;
  scope: TaxRuleScope;
  borneBy: TaxRuleBearer;
  /** Citation printed beside the line, e.g. "Stamp Duty Proc. No. 110/1998". */
  legalBasis: string;
  effectiveFrom: string;
  isActive: boolean;
  /**
   * False when the rate has not been confirmed for this tenant. The line still
   * prints — at zero, labelled unconfirmed — rather than silently vanishing.
   */
  isConfirmed: boolean;
  sortOrder: number;
};

export type CreateTaxRuleInput = {
  code: string;
  label: string;
  labelAm?: string | null;
  kind: TaxRuleKind;
  rate: number | string;
  scope?: TaxRuleScope;
  borneBy?: TaxRuleBearer;
  legalBasis: string;
  effectiveFrom?: string;
  isActive?: boolean;
  isConfirmed?: boolean;
  sortOrder?: number;
};

export type UpdateTaxRuleInput = Partial<Omit<CreateTaxRuleInput, "code">>;

// ─── Cost sheet ───────────────────────────────────────────────────────────────

export type CostSheetLine = {
  code: string;
  label: string;
  labelAm: string | null;
  kind: TaxRuleKind;
  /** The percent applied, or null for FIXED and EXEMPT lines. */
  ratePercent: number | null;
  /** Computed charge in the tenant currency. Zero for EXEMPT. */
  amount: number;
  borneBy: TaxRuleBearer;
  legalBasis: string;
  /** True when the rate is a placeholder awaiting confirmation. */
  unconfirmed: boolean;
};

export type CostSheetPaymentRow = {
  installmentNumber: number;
  label: string;
  dueDate: string;
  amount: number;
  percentage: number;
};

export type CostSheet = {
  unitId: string;
  unitNumber: string;
  unitType: string;
  projectName: string;
  buildingName: string;
  floorName: string;
  areaSqm: number | null;
  currency: string;
  /** Headline unit price before any statutory charge. */
  unitPrice: number;
  /** Charges that fall on the buyer. */
  buyerLines: CostSheetLine[];
  /** Charges that fall on the seller, shown for transparency, not totalled. */
  sellerLines: CostSheetLine[];
  /** unitPrice plus every buyer line. */
  totalPayableByBuyer: number;
  /** The optional instalment plan the sheet was generated against. */
  paymentSchedule: CostSheetPaymentRow[];
  /** Codes whose rate is still unconfirmed, surfaced for a visible warning. */
  unconfirmedCodes: string[];
  issuedAt: string;
  issuedByName: string;
  issuedById: string;
};

export type GenerateCostSheetInput = {
  /** Optional plan to print alongside the charges. */
  downPaymentPercent?: number;
  installmentsCount?: number;
  handoverPercent?: number;
  /** Overrides the unit's list price, e.g. after a negotiated discount. */
  agreedPrice?: number;
};

// ─── Unit matching ────────────────────────────────────────────────────────────

/**
 * Buyer preferences used to match inventory. These already exist on SiteVisit,
 * captured during the visit, so matching reads them rather than adding a new
 * place for an agent to type the same thing twice.
 */
export type UnitPreferences = {
  budgetETB: number | null;
  preferredSqm: number | null;
  bedroomCount: number | null;
  preferredFloor: string | null;
  propertyType: string | null;
  facingDirection: string | null;
  purpose: string | null;
};

export type UnitMatch = {
  unitId: string;
  unitNumber: string;
  type: string;
  status: string;
  price: string;
  areaSqm: number | null;
  floorNumber: number;
  buildingName: string;
  projectName: string;
  /** 0-100. How well the unit fits the stated preferences. */
  matchScore: number;
  /** Human-readable reasons, already resolved against the preferences. */
  matchReasons: string[];
  /** Reasons the unit is an imperfect fit, e.g. over budget. */
  matchWarnings: string[];
};

export type UnitMatchResponse = {
  entityType: "Lead" | "Customer";
  entityId: string;
  /** Null when no site visit has captured preferences yet. */
  preferences: UnitPreferences | null;
  matches: UnitMatch[];
};
