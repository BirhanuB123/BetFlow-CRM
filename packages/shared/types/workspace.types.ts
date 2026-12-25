/**
 * Agent daily workspace types — the Today queue, smart lists, saved filters,
 * and the first-contact response-time metrics shared by apps/api and apps/web.
 */

// ─── Today queue ──────────────────────────────────────────────────────────────

/** What put a row in the Today queue. Drives its icon and primary action. */
export const TODAY_ITEM_KINDS = [
  "OVERDUE_FOLLOW_UP",
  "TASK",
  "MEETING",
  "SITE_VISIT",
  "NEW_LEAD",
  "EXPIRING_HOLD",
] as const;

export type TodayItemKind = (typeof TODAY_ITEM_KINDS)[number];

/**
 * How hard the row is shouting. Sort order is OVERDUE → DUE_SOON → TODAY →
 * WAITING, so an agent working top to bottom clears the most urgent work first.
 */
export const TODAY_URGENCIES = [
  "OVERDUE",
  "DUE_SOON",
  "TODAY",
  "WAITING",
] as const;

export type TodayUrgency = (typeof TODAY_URGENCIES)[number];

/**
 * The single action offered on a row. The API returns the action *kind* only —
 * never a display label — so the web app renders it through useTranslation.
 */
export const TODAY_ACTIONS = [
  "LOG_OUTCOME",
  "COMPLETE_TASK",
  "CONFIRM_VISIT",
  "CALL_LEAD",
  "REVIEW_HOLD",
  "OPEN_RECORD",
] as const;

export type TodayAction = (typeof TODAY_ACTIONS)[number];

export type TodayContact = {
  id: string;
  entityType: "Lead" | "Customer";
  name: string;
  phone: string | null;
};

export type TodayItem = {
  /** Stable composite id — `${kind}:${entityId}` — unique within one response. */
  id: string;
  kind: TodayItemKind;
  urgency: TodayUrgency;
  /** Record title. Real data (a lead or unit name), so it is not translated. */
  title: string;
  /** Optional second line of data, e.g. a call purpose or unit number. */
  subtitle: string | null;
  /** ISO timestamp the row is due at, when the row has a due time. */
  dueAt: string | null;
  /** Minutes past due. Null unless urgency is OVERDUE. */
  overdueByMinutes: number | null;
  /**
   * For NEW_LEAD rows: minutes the lead has waited for a first contact.
   * This is the response-time metric surfaced on the leads list too.
   */
  waitingMinutes: number | null;
  entityType: "Lead" | "Customer" | "Task" | "Meeting" | "SiteVisit" | "Reservation";
  entityId: string;
  /** The contact to call/message, when the row has one. */
  contact: TodayContact | null;
  primaryAction: TodayAction;
};

export type TodayQueue = {
  /** ISO timestamp the queue was computed at. */
  generatedAt: string;
  items: TodayItem[];
  /** Per-kind totals before the response limit was applied. */
  counts: Record<TodayItemKind, number>;
  /** True when the signed-in user sees the whole tenant rather than own records. */
  scopedToTeam: boolean;
};

// ─── Smart lists ──────────────────────────────────────────────────────────────

/**
 * Built-in saved views. Keys are stable identifiers used as query parameters;
 * their human labels live in the web i18n dictionaries, not here.
 */
export const SMART_LIST_KEYS = [
  "NEW_UNCONTACTED",
  "NO_CONTACT_7D",
  "VISIT_NO_FOLLOWUP",
  "NO_NEXT_ACTION",
  "HOT_DEALS",
] as const;

export type SmartListKey = (typeof SMART_LIST_KEYS)[number];

export type SmartListSummary = {
  key: SmartListKey;
  /** Live row count for the signed-in user's scope. */
  count: number;
};

export type SmartListsResponse = {
  entityType: SavedFilterEntity;
  lists: SmartListSummary[];
  saved: SavedFilterSummary[];
  scopedToTeam: boolean;
};

// ─── Saved filters ────────────────────────────────────────────────────────────

export const SAVED_FILTER_ENTITIES = ["Lead", "Customer"] as const;

export type SavedFilterEntity = (typeof SAVED_FILTER_ENTITIES)[number];

/** The filter criteria a user can persist. All fields are optional. */
export type SavedFilterCriteria = {
  q?: string;
  status?: string;
  sourceId?: string;
  ownerId?: string;
  smartList?: SmartListKey;
};

export type SavedFilterSummary = {
  id: string;
  name: string;
  entityType: SavedFilterEntity;
  criteria: SavedFilterCriteria;
  isShared: boolean;
  count?: number;
};

export type CreateSavedFilterInput = {
  name: string;
  entityType: SavedFilterEntity;
  criteria: SavedFilterCriteria;
  isShared?: boolean;
};

export type UpdateSavedFilterInput = {
  name?: string;
  criteria?: SavedFilterCriteria;
  isShared?: boolean;
};

// ─── Response time & next action (leads list enrichment) ──────────────────────

/**
 * First-contact responsiveness for a lead. `firstContactAt` is the earliest of
 * any logged call, meeting, or site visit; until one exists the lead is still
 * waiting and `waitingMinutes` keeps climbing.
 */
export type ResponseTime = {
  firstContactAt: string | null;
  /** Minutes from lead creation to first contact, once contacted. */
  responseMinutes: number | null;
  /** Minutes the lead has been waiting, while still uncontacted. */
  waitingMinutes: number | null;
  /** Convenience flag: no call, meeting, or visit has ever been logged. */
  uncontacted: boolean;
};

/** The agreed next step on a record, or null when nothing is scheduled. */
export type NextAction = {
  taskId: string;
  title: string;
  dueAt: string | null;
  overdue: boolean;
};

/** Payload for recording the agreed next step after logging an interaction. */
export type LogNextActionInput = {
  entityType: "Lead" | "Customer";
  entityId: string;
  title: string;
  dueDate: string;
  /** Optional free-text outcome of the interaction just logged. */
  outcome?: string;
};

// ─── Options endpoints ────────────────────────────────────────────────────────

/**
 * Lightweight picker row. Dropdowns use this instead of the full paginated
 * record so agents on weak connections are not downloading whole lists.
 */
export type ContactOption = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
};
