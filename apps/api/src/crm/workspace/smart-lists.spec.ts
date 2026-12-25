import { BadRequestException } from '@nestjs/common';
import {
  HOT_DEAL_PROBABILITY,
  SMART_LISTS_BY_ENTITY,
  STALE_CONTACT_DAYS,
  assertSmartListApplies,
  customerSmartListWhere,
  leadSmartListWhere,
  parseSmartListKey,
  staleCutoff,
} from './smart-lists';

const NOW = new Date('2026-12-25T10:00:00.000Z');

describe('smart lists', () => {
  describe('parseSmartListKey', () => {
    it('accepts a known key case-insensitively', () => {
      expect(parseSmartListKey('new_uncontacted')).toBe('NEW_UNCONTACTED');
      expect(parseSmartListKey('  HOT_DEALS ')).toBe('HOT_DEALS');
    });

    it('rejects an unknown key', () => {
      expect(() => parseSmartListKey('DROP TABLE')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('assertSmartListApplies', () => {
    it('rejects a customer-only list on leads', () => {
      expect(() => assertSmartListApplies('HOT_DEALS', 'Lead')).toThrow(
        BadRequestException,
      );
    });

    it('rejects a lead-only list on customers', () => {
      expect(() =>
        assertSmartListApplies('NEW_UNCONTACTED', 'Customer'),
      ).toThrow(BadRequestException);
    });

    it('accepts lists declared for the entity', () => {
      for (const key of SMART_LISTS_BY_ENTITY.Lead) {
        expect(() => assertSmartListApplies(key, 'Lead')).not.toThrow();
      }
      for (const key of SMART_LISTS_BY_ENTITY.Customer) {
        expect(() => assertSmartListApplies(key, 'Customer')).not.toThrow();
      }
    });
  });

  it('computes the staleness cutoff from the configured window', () => {
    expect(staleCutoff(NOW)).toEqual(
      new Date(NOW.getTime() - STALE_CONTACT_DAYS * 86_400_000),
    );
  });

  describe('leadSmartListWhere', () => {
    it('NEW_UNCONTACTED requires no interaction of any kind', () => {
      const where = leadSmartListWhere('NEW_UNCONTACTED', NOW);

      expect(where).toMatchObject({
        status: 'NEW',
        convertedAt: null,
        callLogs: { none: {} },
        meetings: { none: {} },
        siteVisits: { none: {} },
      });
    });

    it('NO_CONTACT_7D ignores leads created inside the window', () => {
      const where = leadSmartListWhere('NO_CONTACT_7D', NOW);
      const cutoff = staleCutoff(NOW);

      // A lead created today must not be reported as neglected.
      expect(where.createdAt).toEqual({ lt: cutoff });
      expect(where.status).toEqual({ notIn: ['CONVERTED', 'LOST'] });
    });

    it('NO_CONTACT_7D counts only interactions that actually happened', () => {
      const where = leadSmartListWhere('NO_CONTACT_7D', NOW);
      const cutoff = staleCutoff(NOW);

      // A pending call or a merely scheduled meeting is not contact.
      expect(where.callLogs).toEqual({
        none: { completedAt: { gte: cutoff } },
      });
      expect(where.meetings).toEqual({
        none: { status: 'COMPLETED', date: { gte: cutoff } },
      });
      expect(where.siteVisits).toEqual({
        none: { status: 'COMPLETED', date: { gte: cutoff } },
      });
    });

    it('VISIT_NO_FOLLOWUP needs a completed visit and nothing scheduled', () => {
      const where = leadSmartListWhere('VISIT_NO_FOLLOWUP', NOW);

      expect(where.siteVisits).toEqual({ some: { status: 'COMPLETED' } });
      expect(where.callLogs).toEqual({ none: { status: 'PENDING' } });
      expect(where.meetings).toEqual({ none: { status: 'SCHEDULED' } });
    });

    it('NO_NEXT_ACTION excludes closed leads', () => {
      const where = leadSmartListWhere('NO_NEXT_ACTION', NOW);

      expect(where.status).toEqual({ notIn: ['CONVERTED', 'LOST'] });
      expect(where.convertedAt).toBeNull();
    });

    it('rejects a customer-only key', () => {
      expect(() => leadSmartListWhere('HOT_DEALS', NOW)).toThrow(
        BadRequestException,
      );
    });
  });

  describe('customerSmartListWhere', () => {
    it('HOT_DEALS looks for high-probability deals without a contract', () => {
      const where = customerSmartListWhere('HOT_DEALS', NOW);

      expect(where.deals).toEqual({
        some: {
          stage: { probability: { gte: HOT_DEAL_PROBABILITY } },
          contracts: { none: {} },
        },
      });
    });

    it('NO_CONTACT_7D applies the same staleness rule as leads', () => {
      const where = customerSmartListWhere('NO_CONTACT_7D', NOW);
      const cutoff = staleCutoff(NOW);

      expect(where.createdAt).toEqual({ lt: cutoff });
      expect(where.callLogs).toEqual({
        none: { completedAt: { gte: cutoff } },
      });
    });

    it('rejects a lead-only key', () => {
      expect(() => customerSmartListWhere('NEW_UNCONTACTED', NOW)).toThrow(
        BadRequestException,
      );
    });
  });
});
