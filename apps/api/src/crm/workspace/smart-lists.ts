import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  SMART_LIST_KEYS,
  type SavedFilterEntity,
  type SmartListKey,
} from '@betflow/shared';

/** A record is "stale" once nothing has happened on it for this long. */
export const STALE_CONTACT_DAYS = 7;

/** Deal stages at or above this win probability count as hot. */
export const HOT_DEAL_PROBABILITY = 60;

/** Which built-ins apply to which entity. */
export const SMART_LISTS_BY_ENTITY: Record<
  SavedFilterEntity,
  readonly SmartListKey[]
> = {
  Lead: [
    'NEW_UNCONTACTED',
    'NO_CONTACT_7D',
    'VISIT_NO_FOLLOWUP',
    'NO_NEXT_ACTION',
  ],
  Customer: ['NO_CONTACT_7D', 'VISIT_NO_FOLLOWUP', 'HOT_DEALS'],
};

export function parseSmartListKey(value: string): SmartListKey {
  const upper = value?.trim().toUpperCase();
  if (!SMART_LIST_KEYS.includes(upper as SmartListKey)) {
    throw new BadRequestException(
      `smartList must be one of: ${SMART_LIST_KEYS.join(', ')}`,
    );
  }
  return upper as SmartListKey;
}

export function assertSmartListApplies(
  key: SmartListKey,
  entityType: SavedFilterEntity,
) {
  if (!SMART_LISTS_BY_ENTITY[entityType].includes(key)) {
    throw new BadRequestException(
      `Smart list ${key} does not apply to ${entityType}. Valid: ${SMART_LISTS_BY_ENTITY[entityType].join(', ')}`,
    );
  }
}

export function staleCutoff(now: Date): Date {
  return new Date(now.getTime() - STALE_CONTACT_DAYS * 86_400_000);
}

/**
 * "Contact" means an interaction that actually happened — a completed call,
 * meeting, or site visit — not merely one that was scheduled. A record counts
 * as stale when no such interaction falls after the cutoff.
 */
function noContactSince(cutoff: Date) {
  return {
    callLogs: { none: { completedAt: { gte: cutoff } } },
    meetings: { none: { status: 'COMPLETED', date: { gte: cutoff } } },
    siteVisits: { none: { status: 'COMPLETED', date: { gte: cutoff } } },
  };
}

/**
 * Built-in smart list filters for leads.
 *
 * NO_CONTACT_7D also requires the lead to be older than the cutoff, so a lead
 * created this morning is not immediately reported as neglected.
 *
 * VISIT_NO_FOLLOWUP approximates "no follow-up after the visit" as "a completed
 * visit exists and nothing is currently scheduled". Prisma cannot compare one
 * relation's date against another's inside a single filter, and the business
 * question an agent actually asks is "is anything lined up?" — so a pending
 * call or an open task both clear the row.
 */
export function leadSmartListWhere(
  key: SmartListKey,
  now: Date,
): Prisma.LeadWhereInput {
  const cutoff = staleCutoff(now);

  switch (key) {
    case 'NEW_UNCONTACTED':
      return {
        status: 'NEW',
        convertedAt: null,
        callLogs: { none: {} },
        meetings: { none: {} },
        siteVisits: { none: {} },
      };

    case 'NO_CONTACT_7D':
      return {
        convertedAt: null,
        status: { notIn: ['CONVERTED', 'LOST'] },
        createdAt: { lt: cutoff },
        ...noContactSince(cutoff),
      };

    case 'VISIT_NO_FOLLOWUP':
      return {
        convertedAt: null,
        siteVisits: { some: { status: 'COMPLETED' } },
        callLogs: { none: { status: 'PENDING' } },
        meetings: { none: { status: 'SCHEDULED' } },
      };

    case 'NO_NEXT_ACTION':
      return {
        convertedAt: null,
        status: { notIn: ['CONVERTED', 'LOST'] },
        callLogs: { none: { status: 'PENDING' } },
        meetings: { none: { status: 'SCHEDULED' } },
        siteVisits: { none: { status: 'SCHEDULED' } },
      };

    default:
      throw new BadRequestException(
        `Smart list ${key} does not apply to leads`,
      );
  }
}

/** Built-in smart list filters for customers. */
export function customerSmartListWhere(
  key: SmartListKey,
  now: Date,
): Prisma.CustomerWhereInput {
  const cutoff = staleCutoff(now);

  switch (key) {
    case 'NO_CONTACT_7D':
      return {
        createdAt: { lt: cutoff },
        ...noContactSince(cutoff),
      };

    case 'VISIT_NO_FOLLOWUP':
      return {
        siteVisits: { some: { status: 'COMPLETED' } },
        callLogs: { none: { status: 'PENDING' } },
        meetings: { none: { status: 'SCHEDULED' } },
      };

    case 'HOT_DEALS':
      return {
        deals: {
          some: {
            stage: { probability: { gte: HOT_DEAL_PROBABILITY } },
            contracts: { none: {} },
          },
        },
      };

    default:
      throw new BadRequestException(
        `Smart list ${key} does not apply to customers`,
      );
  }
}
