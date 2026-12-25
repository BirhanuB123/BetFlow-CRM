import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContactTimelineService } from './contact-timeline.service';

type Sources = Partial<
  Record<
    | 'callLog'
    | 'meeting'
    | 'siteVisit'
    | 'note'
    | 'document'
    | 'auditLog'
    | 'smsOutbox',
    unknown[]
  >
>;

function buildPrisma(
  sources: Sources = {},
  contact: { lead?: unknown; customer?: unknown; originLead?: unknown } = {},
) {
  const findMany = (key: keyof Sources) =>
    jest.fn().mockResolvedValue(sources[key] ?? []);

  const leadFindFirst = jest
    .fn()
    // First call resolves the contact; a later call looks up the origin lead.
    .mockImplementation(({ where }: any) => {
      if (where?.convertedCustomerId) {
        return Promise.resolve(contact.originLead ?? null);
      }
      return Promise.resolve(
        contact.lead === undefined
          ? { id: 'lead-1', phone: null }
          : contact.lead,
      );
    });

  return {
    lead: { findFirst: leadFindFirst, findMany: findMany('callLog') },
    customer: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          contact.customer === undefined
            ? { id: 'cust-1', phone: null }
            : contact.customer,
        ),
    },
    callLog: { findMany: findMany('callLog') },
    meeting: { findMany: findMany('meeting') },
    siteVisit: { findMany: findMany('siteVisit') },
    note: { findMany: findMany('note') },
    document: { findMany: findMany('document') },
    auditLog: { findMany: findMany('auditLog') },
    smsOutbox: { findMany: findMany('smsOutbox') },
  };
}

describe('ContactTimelineService', () => {
  describe('validation', () => {
    it('rejects an unsupported entity type', async () => {
      const service = new ContactTimelineService(buildPrisma() as never);

      await expect(service.timeline('Deal', 'deal-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects a malformed before cursor', async () => {
      const service = new ContactTimelineService(buildPrisma() as never);

      await expect(
        service.timeline('Lead', 'lead-1', { before: 'yesterday' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404s on a missing lead', async () => {
      const service = new ContactTimelineService(
        buildPrisma({}, { lead: null }) as never,
      );

      await expect(service.timeline('Lead', 'ghost')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('404s on a missing customer', async () => {
      const service = new ContactTimelineService(
        buildPrisma({}, { customer: null }) as never,
      );

      await expect(
        service.timeline('Customer', 'ghost'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('merging', () => {
    it('returns an empty timeline when nothing has happened', async () => {
      const service = new ContactTimelineService(buildPrisma() as never);

      const result = await service.timeline('Lead', 'lead-1');

      expect(result.events).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });

    it('merges every source newest-first', async () => {
      const prisma = buildPrisma({
        callLog: [
          {
            id: 'c1',
            subject: 'Intro call',
            callType: 'OUTBOUND',
            callPurpose: 'GENERAL_INQUIRY',
            callResult: 'INTERESTED',
            status: 'COMPLETED',
            notes: 'Wants a 3-bed',
            dueDate: new Date('2026-12-20T09:00:00.000Z'),
            completedAt: new Date('2026-12-20T09:30:00.000Z'),
            createdAt: new Date('2026-12-20T09:00:00.000Z'),
          },
        ],
        meeting: [
          {
            id: 'm1',
            title: 'Office meeting',
            meetingType: 'IN_PERSON_OFFICE',
            status: 'COMPLETED',
            notes: null,
            agenda: 'Review plans',
            location: 'Bole',
            date: new Date('2026-12-22T10:00:00.000Z'),
          },
        ],
        siteVisit: [
          {
            id: 'v1',
            status: 'COMPLETED',
            notes: 'Liked floor 8',
            propertyType: 'LUXURY_VILLA',
            demands: null,
            date: new Date('2026-12-23T08:00:00.000Z'),
          },
        ],
        note: [
          {
            id: 'n1',
            content: 'Prefers east facing',
            createdAt: new Date('2026-12-24T07:00:00.000Z'),
            author: { firstName: 'Birhanu', lastName: 'B' },
          },
        ],
        document: [
          {
            id: 'd1',
            name: 'ID copy.pdf',
            category: 'KYC',
            status: 'APPROVED',
            uploadedAt: new Date('2026-12-21T06:00:00.000Z'),
            uploadedBy: { firstName: 'Birhanu', lastName: 'B' },
          },
        ],
        auditLog: [
          {
            id: 'a1',
            action: 'lead.status_changed',
            entityId: 'lead-1',
            newValues: { from: 'NEW', to: 'QUALIFIED' },
            createdAt: new Date('2026-12-25T05:00:00.000Z'),
            user: { firstName: 'Birhanu', lastName: 'B' },
          },
        ],
      });
      const service = new ContactTimelineService(prisma as never);

      const { events } = await service.timeline('Lead', 'lead-1');

      expect(events.map((e) => e.kind)).toEqual([
        'STAGE_CHANGE',
        'NOTE',
        'SITE_VISIT',
        'MEETING',
        'DOCUMENT',
        'CALL',
      ]);
      expect(events[0].body).toBe('New → Qualified');
    });

    it('dates a call by when it completed, not when it was logged', async () => {
      const prisma = buildPrisma({
        callLog: [
          {
            id: 'c1',
            subject: 'Follow-up',
            callType: 'OUTBOUND',
            callPurpose: 'GENERAL_INQUIRY',
            callResult: null,
            status: 'COMPLETED',
            notes: null,
            dueDate: new Date('2026-12-20T09:00:00.000Z'),
            completedAt: new Date('2026-12-24T16:00:00.000Z'),
            createdAt: new Date('2026-12-18T09:00:00.000Z'),
          },
        ],
      });
      const service = new ContactTimelineService(prisma as never);

      const { events } = await service.timeline('Lead', 'lead-1');

      expect(events[0].occurredAt).toBe('2026-12-24T16:00:00.000Z');
    });

    it('classifies Telegram and WhatsApp calls by channel', async () => {
      const prisma = buildPrisma({
        callLog: [
          {
            id: 'c1',
            subject: 'Telegram ping',
            callType: 'TELEGRAM',
            callPurpose: 'GENERAL_INQUIRY',
            callResult: null,
            status: 'COMPLETED',
            notes: null,
            dueDate: new Date('2026-12-20T09:00:00.000Z'),
            completedAt: new Date('2026-12-20T09:00:00.000Z'),
            createdAt: new Date('2026-12-20T09:00:00.000Z'),
          },
        ],
      });
      const service = new ContactTimelineService(prisma as never);

      const { events } = await service.timeline('Lead', 'lead-1');

      expect(events[0].channel).toBe('TELEGRAM');
      expect(events[0].direction).toBeNull();
    });
  });

  describe('SMS matching', () => {
    it('matches messages by subscriber digits, not the exact stored string', async () => {
      const prisma = buildPrisma(
        {},
        { lead: { id: 'lead-1', phone: '+251911223344' } },
      );
      const service = new ContactTimelineService(prisma as never);

      await service.timeline('Lead', 'lead-1');

      expect(prisma.smsOutbox.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            phone: { contains: '911223344' },
          }),
        }),
      );
    });

    it('skips the SMS query when the contact has no phone', async () => {
      const prisma = buildPrisma({}, { lead: { id: 'lead-1', phone: null } });
      const service = new ContactTimelineService(prisma as never);

      await service.timeline('Lead', 'lead-1');

      expect(prisma.smsOutbox.findMany).not.toHaveBeenCalled();
    });
  });

  describe('conversion history', () => {
    it('carries the originating lead’s audit history onto the contact', async () => {
      const prisma = buildPrisma(
        {
          auditLog: [
            {
              id: 'a1',
              action: 'lead.converted',
              entityId: 'lead-9',
              newValues: null,
              createdAt: new Date('2026-12-20T10:00:00.000Z'),
              user: { firstName: 'Birhanu', lastName: 'B' },
            },
          ],
        },
        {
          customer: { id: 'cust-1', phone: null },
          originLead: { id: 'lead-9' },
        },
      );
      const service = new ContactTimelineService(prisma as never);

      const result = await service.timeline('Customer', 'cust-1');

      // Audit rows are keyed by entity id and are not migrated on conversion,
      // so both ids must be queried.
      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            entityId: { in: ['cust-1', 'lead-9'] },
          }),
        }),
      );
      expect(result.convertedFromLeadId).toBe('lead-9');
      expect(result.events[0].fromLeadHistory).toBe(true);
    });

    it('queries only the contact when it was never converted', async () => {
      const prisma = buildPrisma(
        {},
        { customer: { id: 'cust-1', phone: null }, originLead: null },
      );
      const service = new ContactTimelineService(prisma as never);

      const result = await service.timeline('Customer', 'cust-1');

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ entityId: { in: ['cust-1'] } }),
        }),
      );
      expect(result.convertedFromLeadId).toBeNull();
    });

    it('reads interactions off the customer side for a contact', async () => {
      const prisma = buildPrisma(
        {},
        { customer: { id: 'cust-1', phone: null } },
      );
      const service = new ContactTimelineService(prisma as never);

      await service.timeline('Customer', 'cust-1');

      expect(prisma.callLog.findMany.mock.calls[0][0].where).toMatchObject({
        customerId: 'cust-1',
      });
      expect(prisma.note.findMany.mock.calls[0][0].where).toMatchObject({
        entityType: 'Customer',
        entityId: 'cust-1',
      });
    });
  });

  describe('pagination', () => {
    it('caps the page size', async () => {
      const prisma = buildPrisma();
      const service = new ContactTimelineService(prisma as never);

      await service.timeline('Lead', 'lead-1', { limit: 5000 });

      expect(prisma.callLog.findMany.mock.calls[0][0].take).toBe(100);
    });

    it('passes the cursor to every source', async () => {
      const prisma = buildPrisma();
      const service = new ContactTimelineService(prisma as never);
      const before = '2026-12-20T00:00:00.000Z';

      await service.timeline('Lead', 'lead-1', { before });

      expect(prisma.meeting.findMany.mock.calls[0][0].where.date).toEqual({
        lt: new Date(before),
      });
      expect(prisma.note.findMany.mock.calls[0][0].where.createdAt).toEqual({
        lt: new Date(before),
      });
    });

    it('returns a cursor only while more rows remain', async () => {
      const notes = Array.from({ length: 4 }, (_, i) => ({
        id: `n${i}`,
        content: `Note ${i}`,
        createdAt: new Date(Date.UTC(2026, 11, 20 - i)),
        author: null,
      }));
      const service = new ContactTimelineService(
        buildPrisma({ note: notes }) as never,
      );

      const firstPage = await service.timeline('Lead', 'lead-1', { limit: 2 });
      expect(firstPage.events).toHaveLength(2);
      expect(firstPage.nextCursor).toBe(firstPage.events[1].occurredAt);

      const lastPage = await service.timeline('Lead', 'lead-1', { limit: 10 });
      expect(lastPage.nextCursor).toBeNull();
    });
  });
});
