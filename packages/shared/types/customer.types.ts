/**
 * Shared customer types used by both apps/api and apps/web.
 * Extracted from apps/api/src/crm/customers/customers.types.ts.
 */
import type { LeadOriginInfo } from "../utils/phone.utils.js";
import type { NextAction } from "./workspace.types.js";

// ─── Input Types (API) ─────────────────────────────────────────────────────────

export type CreateCustomerInput = {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  title?: string | null;
  accountId?: string | null;
};

export type UpdateCustomerInput = {
  firstName?: string;
  lastName?: string;
  email?: string | null;
  phone?: string | null;
  title?: string | null;
  accountId?: string | null;
};

// ─── Display Types (UI) ───────────────────────────────────────────────────────

export type CustomerType = "Buyer" | "Investor" | "Tenant";
export type CustomerStatus = "Active" | "Onboarding" | "Dormant";

/** Customer shape used on the frontend to display in tables */
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  type: CustomerType;
  owner: string;
  lifetimeValue: string;
  status: CustomerStatus;
};

/**
 * A customer exactly as `GET /customers` returns it — the scalar columns on the
 * Prisma `Customer` model plus the `customerInclude` relations and the derived
 * fields the service attaches.
 */
export type ApiCustomer = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  title?: string | null;
  accountId?: string | null;
  account?: { id: string; name: string } | null;
  createdAt?: string;
  _count: {
    deals: number;
    reservations: number;
    contracts: number;
  };
  /** Derived from the phone's country code by classifyLeadOrigin. */
  diasporaTag?: LeadOriginInfo;
  /** The agreed next step on this contact, or null when nothing is scheduled. */
  nextAction?: NextAction | null;
};

export type CustomerOption = {
  id: string;
  firstName: string;
  lastName: string;
};

export type NewCustomer = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalId?: string;
  tinNumber?: string;
  address?: string;
  city?: string;
  country?: string;
};

export type CustomerDetail = ApiCustomer & {
  deals?: Array<{
    id: string;
    title: string;
    amount: number;
    status: string;
    createdAt: string;
  }>;
  reservations?: Array<{
    id: string;
    reservationNumber: string;
    status: string;
    createdAt: string;
    unit?: { id: string; unitNumber: string } | null;
  }>;
  contracts?: Array<{
    id: string;
    contractNumber: string;
    status: string;
    totalPrice: number;
    createdAt: string;
  }>;
};

