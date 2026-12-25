/**
 * Command palette search and the unified contact timeline.
 */

// ─── Command palette ──────────────────────────────────────────────────────────

export const SEARCH_RESULT_KINDS = [
  "LEAD",
  "CUSTOMER",
  "DEAL",
  "UNIT",
] as const;

export type SearchResultKind = (typeof SEARCH_RESULT_KINDS)[number];

/** Why a row matched, so the palette can show the matching phone or number. */
export const SEARCH_MATCH_FIELDS = [
  "NAME",
  "PHONE",
  "EMAIL",
  "COMPANY",
  "UNIT_NUMBER",
] as const;

export type SearchMatchField = (typeof SEARCH_MATCH_FIELDS)[number];

export type SearchResult = {
  /** Composite id, unique within one response: `${kind}:${id}`. */
  id: string;
  kind: SearchResultKind;
  entityId: string;
  /** Primary line — a person's name, deal name, or unit number. */
  title: string;
  /** Secondary line: company, account, stage, or project. */
  subtitle: string | null;
  /** The value that matched, shown so the agent can confirm the hit. */
  matchedOn: SearchMatchField;
  matchedValue: string | null;
  /** Phone for the quick-dial affordance, when the record has one. */
  phone: string | null;
  /** In-app destination for the result. */
  href: string;
};

export type SearchResponse = {
  query: string;
  /** True when the query was interpreted as a phone number. */
  phoneQuery: boolean;
  results: SearchResult[];
  /** Total matches per kind before the per-kind limit was applied. */
  counts: Record<SearchResultKind, number>;
  /** Kinds omitted because the user lacks the permission to read them. */
  deniedKinds: SearchResultKind[];
};

// ─── Unified contact timeline ─────────────────────────────────────────────────

export const TIMELINE_EVENT_KINDS = [
  "CALL",
  "SMS",
  "MEETING",
  "SITE_VISIT",
  "NOTE",
  "DOCUMENT",
  "STAGE_CHANGE",
] as const;

export type TimelineEventKind = (typeof TIMELINE_EVENT_KINDS)[number];

/** Direction, where the channel has one. */
export type TimelineDirection = "INBOUND" | "OUTBOUND" | null;

export type TimelineEvent = {
  /** Composite id, unique within one response: `${kind}:${sourceId}`. */
  id: string;
  kind: TimelineEventKind;
  /** ISO timestamp the event happened at. Drives ordering. */
  occurredAt: string;
  /** Headline. Real data, so it is not translated. */
  title: string;
  /** Free-text body: note content, call notes, meeting agenda. */
  body: string | null;
  /** Enum-ish status (COMPLETED, PENDING, DELIVERED…) for a status pill. */
  status: string | null;
  direction: TimelineDirection;
  /** Channel for calls and messages: CALL, SMS, TELEGRAM, WHATSAPP. */
  channel: string | null;
  /** Who recorded it, when known. */
  actor: string | null;
  /**
   * True when the event predates a lead-to-customer conversion — it belongs to
   * the originating lead and is carried forward onto the contact.
   */
  fromLeadHistory: boolean;
};

export type ContactTimeline = {
  entityType: "Lead" | "Customer";
  entityId: string;
  events: TimelineEvent[];
  /**
   * Keyset cursor: the ISO timestamp to pass back as `before` for the next
   * page. Null when the stream is exhausted.
   */
  nextCursor: string | null;
  /** The lead this contact was converted from, when history was carried over. */
  convertedFromLeadId: string | null;
};

// ─── Duplicate detection ──────────────────────────────────────────────────────

export type DuplicateMatch = {
  kind: "LEAD" | "CUSTOMER";
  entityId: string;
  name: string;
  phone: string | null;
  /** Lead status, or null for a customer. */
  status: string | null;
  ownerName: string | null;
  href: string;
};

export type DuplicateCheckResponse = {
  /** The normalized form the phone was compared as. */
  normalizedPhone: string | null;
  matches: DuplicateMatch[];
};
