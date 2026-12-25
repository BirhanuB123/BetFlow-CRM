import { TodayService } from './today.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

const NOW = new Date('2026-12-25T10:00:00.000Z');

function agent(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: 'user-agent',
    email: 'agent@betflow.test',
    roles: ['Agent'],
    permissions: ['leads.manage'],
    ...overrides,
  };
}

function manager(): AuthenticatedUser {
  return agent({ id: 'user-manager', roles: ['Sales Manager'] });
}

/** Empty result sets by default; each test fills in only what it cares about. */
function buildPrisma(overrides: Record<string, unknown[]> = {}) {
  const resolve = (key: string) =>
    jest.fn().mockResolvedValue(overrides[key] ?? []);

  return {
    callLog: { findMany: resolve('callLog') },
    task: { findMany: resolve('task') },
    meeting: { findMany: resolve('meeting') },
    siteVisit: { findMany: resolve('siteVisit') },
    lead: { findMany: resolve('lead') },
    reservation: { findMany: resolve('reservation') },
  };
}

describe('TodayService', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('returns an empty queue with zeroed counts when nothing is due', async () => {
    const prisma = buildPrisma();
    const service = new TodayService(prisma as never);

    const result = await service.queue(agent());

    expect(result.items).toEqual([]);
    expect(result.counts).toEqual({
      OVERDUE_FOLLOW_UP: 0,
      TASK: 0,
      MEETING: 0,
      SITE_VISIT: 0,
      NEW_LEAD: 0,
      EXPIRING_HOLD: 0,
    });
    expect(result.generatedAt).toBe(NOW.toISOString());
  });

  it('orders overdue work ahead of today’s work and waiting leads last', async () => {
    const prisma = buildPrisma({
      callLog: [
        {
          id: 'call-1',
          subject: 'Chase proforma',
          callPurpose: 'PROPOSAL_REVIEW',
          dueDate: new Date('2026-12-24T09:00:00.000Z'), // overdue by a day
          lead: null,
          customer: {
            id: 'cust-1',
            firstName: 'Saron',
            lastName: 'Taddesse',
            phone: '0911223344',
          },
        },
      ],
      meeting: [
        {
          id: 'meet-1',
          title: 'Bole site walkthrough',
          meetingType: 'IN_PERSON_OFFICE',
          location: 'Bole Medhanialem',
          date: new Date('2026-12-25T15:00:00.000Z'), // later today
          lead: null,
          customer: {
            id: 'cust-2',
            firstName: 'Dawit',
            lastName: 'Yohannes',
            phone: null,
          },
        },
      ],
      lead: [
        {
          id: 'lead-1',
          firstName: 'Mulugeta',
          lastName: 'Bekele',
          phone: '0922334455',
          company: null,
          createdAt: new Date('2026-12-25T07:00:00.000Z'),
          source: { name: 'Facebook' },
        },
      ],
    });
    const service = new TodayService(prisma as never);

    const result = await service.queue(agent());

    expect(result.items.map((i) => i.kind)).toEqual([
      'OVERDUE_FOLLOW_UP',
      'MEETING',
      'NEW_LEAD',
    ]);
    expect(result.items[0].urgency).toBe('OVERDUE');
    expect(result.items[0].overdueByMinutes).toBe(25 * 60);
    expect(result.items[1].urgency).toBe('TODAY');
    expect(result.items[2].urgency).toBe('WAITING');
  });

  it('reports how long an uncontacted lead has waited for first contact', async () => {
    const prisma = buildPrisma({
      lead: [
        {
          id: 'lead-1',
          firstName: 'Hanna',
          lastName: 'Girma',
          phone: '0911000111',
          company: 'Diaspora Buyer',
          createdAt: new Date('2026-12-25T07:30:00.000Z'), // 150 minutes ago
          source: null,
        },
      ],
    });
    const service = new TodayService(prisma as never);

    const [item] = (await service.queue(agent())).items;

    expect(item.kind).toBe('NEW_LEAD');
    expect(item.waitingMinutes).toBe(150);
    expect(item.overdueByMinutes).toBeNull();
    expect(item.primaryAction).toBe('CALL_LEAD');
    expect(item.contact).toEqual({
      id: 'lead-1',
      entityType: 'Lead',
      name: 'Hanna Girma',
      phone: '0911000111',
    });
  });

  it('marks work due within the hour as DUE_SOON rather than TODAY', async () => {
    const prisma = buildPrisma({
      task: [
        {
          id: 'task-1',
          title: 'Send updated price list',
          category: 'CLIENT_FOLLOWUP',
          dueDate: new Date('2026-12-25T10:30:00.000Z'), // 30 minutes out
          status: 'TODO',
          entityType: 'Lead',
          entityId: 'lead-9',
        },
      ],
    });
    const service = new TodayService(prisma as never);

    const [item] = (await service.queue(agent())).items;

    expect(item.urgency).toBe('DUE_SOON');
    expect(item.primaryAction).toBe('COMPLETE_TASK');
    expect(item.subtitle).toBe('Client Followup');
  });

  it('scopes an agent to their own leads and tasks', async () => {
    const prisma = buildPrisma();
    const service = new TodayService(prisma as never);

    await service.queue(agent());

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ ownerId: 'user-agent' }),
      }),
    );
    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ assigneeId: 'user-agent' }),
      }),
    );
  });

  it('lets a sales manager see the whole team', async () => {
    const prisma = buildPrisma();
    const service = new TodayService(prisma as never);

    const result = await service.queue(manager());

    expect(result.scopedToTeam).toBe(true);
    const leadWhere = prisma.lead.findMany.mock.calls[0][0].where;
    expect(leadWhere).not.toHaveProperty('ownerId');
    const taskWhere = prisma.task.findMany.mock.calls[0][0].where;
    expect(taskWhere).not.toHaveProperty('assigneeId');
  });

  it('only counts holds expiring within the next 48 hours', async () => {
    const prisma = buildPrisma();
    const service = new TodayService(prisma as never);

    await service.queue(agent());

    const where = prisma.reservation.findMany.mock.calls[0][0].where;
    expect(where.status).toEqual({ in: ['PENDING', 'APPROVED'] });
    expect(where.expiryDate.lte).toEqual(new Date('2026-12-27T10:00:00.000Z'));
  });

  it('keeps full counts while limiting the rows returned', async () => {
    const leads = Array.from({ length: 5 }, (_, i) => ({
      id: `lead-${i}`,
      firstName: 'Lead',
      lastName: String(i),
      phone: null,
      company: null,
      createdAt: new Date(NOW.getTime() - (i + 1) * 60_000),
      source: null,
    }));
    const prisma = buildPrisma({ lead: leads });
    const service = new TodayService(prisma as never);

    const result = await service.queue(agent(), 2);

    expect(result.items).toHaveLength(2);
    expect(result.counts.NEW_LEAD).toBe(5);
    // Longest-waiting lead first among equally non-urgent rows.
    expect(result.items[0].entityId).toBe('lead-4');
  });

  it('labels a site visit with the contact name and a hold with the unit', async () => {
    const prisma = buildPrisma({
      siteVisit: [
        {
          id: 'visit-1',
          date: new Date('2026-12-25T14:00:00.000Z'),
          propertyType: 'LUXURY_VILLA',
          notes: null,
          lead: {
            id: 'lead-5',
            firstName: 'Abebe',
            lastName: 'Kebede',
            phone: '0911223344',
          },
          customer: null,
        },
      ],
      reservation: [
        {
          id: 'res-1',
          reservationNumber: 'RSV-001',
          expiryDate: new Date('2026-12-26T10:00:00.000Z'),
          customer: {
            id: 'cust-3',
            firstName: 'Tigist',
            lastName: 'Alemu',
            phone: '0933445566',
          },
          unit: { unitNumber: 'B-402' },
        },
      ],
    });
    const service = new TodayService(prisma as never);

    const result = await service.queue(agent());
    const visit = result.items.find((i) => i.kind === 'SITE_VISIT');
    const hold = result.items.find((i) => i.kind === 'EXPIRING_HOLD');

    expect(visit?.title).toBe('Abebe Kebede');
    expect(visit?.subtitle).toBe('Luxury Villa');
    expect(visit?.primaryAction).toBe('CONFIRM_VISIT');
    expect(hold?.title).toBe('Unit B-402');
    expect(hold?.subtitle).toBe('Tigist Alemu');
    expect(hold?.primaryAction).toBe('REVIEW_HOLD');
  });
});
