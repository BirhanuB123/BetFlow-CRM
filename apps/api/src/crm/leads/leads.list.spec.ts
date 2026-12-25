import { BadRequestException } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { AiScoringService } from './ai-scoring.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

const NOW = new Date('2026-12-25T10:00:00.000Z');

function user(
  id = 'user-agent',
  roles: string[] = ['Agent'],
): AuthenticatedUser {
  return {
    id,
    email: `${id}@betflow.test`,
    roles,
    permissions: ['leads.manage'],
  };
}

type LeadRow = {
  id: string;
  createdAt: Date;
  callLogs?: { completedAt: Date | null }[];
  meetings?: { date: Date }[];
  siteVisits?: { date: Date }[];
};

function leadRow(row: LeadRow) {
  return {
    firstName: 'Abebe',
    lastName: 'Kebede',
    company: null,
    email: null,
    phone: '0911223344',
    status: 'NEW',
    sourceId: null,
    ownerId: 'user-agent',
    convertedAt: null,
    convertedCustomerId: null,
    source: { id: 's1', name: 'Website' },
    owner: { id: 'user-agent', firstName: 'A', lastName: 'B' },
    callLogs: [],
    meetings: [],
    siteVisits: [],
    ...row,
  };
}

function buildPrisma(leads: unknown[] = [], tasks: unknown[] = []) {
  return {
    lead: {
      count: jest.fn().mockResolvedValue(leads.length),
      findMany: jest.fn().mockResolvedValue(leads),
    },
    task: { findMany: jest.fn().mockResolvedValue(tasks) },
  };
}

function buildService(prisma: unknown) {
  const savedFilters = { list: jest.fn().mockResolvedValue([]) };
  return new LeadsService(
    prisma as never,
    new AiScoringService(),
    savedFilters as never,
  );
}

describe('LeadsService.list — pagination, response time, next action', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('returns a paginated envelope with defaults', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    const result = await service.list(user());

    expect(result).toMatchObject({ data: [], total: 0, page: 1, limit: 25 });
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 25 }),
    );
  });

  it('applies skip and take from page and limit', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    await service.list(user(), { page: 3, limit: 10 });

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20, take: 10 }),
    );
  });

  it('caps limit at 100 so a client cannot request the whole table', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    const result = await service.list(user(), { limit: 5000 });

    expect(result.limit).toBe(100);
    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('reports waiting time for a lead nobody has contacted', async () => {
    const prisma = buildPrisma([
      leadRow({
        id: 'lead-1',
        createdAt: new Date('2026-12-25T08:00:00.000Z'),
      }),
    ]);
    const service = buildService(prisma);

    const { data } = await service.list(user());

    expect((data[0] as any).responseTime).toEqual({
      firstContactAt: null,
      responseMinutes: null,
      waitingMinutes: 120,
      uncontacted: true,
    });
  });

  it('reports response time from the earliest completed interaction', async () => {
    const prisma = buildPrisma([
      leadRow({
        id: 'lead-1',
        createdAt: new Date('2026-12-24T08:00:00.000Z'),
        // The meeting happened before the call, so it is the first contact.
        callLogs: [{ completedAt: new Date('2026-12-24T12:00:00.000Z') }],
        meetings: [{ date: new Date('2026-12-24T09:30:00.000Z') }],
      }),
    ]);
    const service = buildService(prisma);

    const { data } = await service.list(user());

    expect((data[0] as any).responseTime).toEqual({
      firstContactAt: new Date('2026-12-24T09:30:00.000Z').toISOString(),
      responseMinutes: 90,
      waitingMinutes: null,
      uncontacted: false,
    });
  });

  it('only counts interactions that completed, not ones merely scheduled', async () => {
    const prisma = buildPrisma([
      leadRow({
        id: 'lead-1',
        createdAt: new Date('2026-12-25T08:00:00.000Z'),
        callLogs: [],
      }),
    ]);
    const service = buildService(prisma);

    await service.list(user());

    // The include filters pending calls out before they reach the calculation.
    const include = prisma.lead.findMany.mock.calls[0][0].include;
    expect(include.callLogs.where).toEqual({ completedAt: { not: null } });
    expect(include.meetings.where).toEqual({ status: 'COMPLETED' });
    expect(include.siteVisits.where).toEqual({ status: 'COMPLETED' });
  });

  it('attaches the earliest open task as the next action', async () => {
    const prisma = buildPrisma(
      [leadRow({ id: 'lead-1', createdAt: NOW })],
      [
        {
          id: 'task-late',
          title: 'Later step',
          dueDate: new Date('2026-12-30T09:00:00.000Z'),
          entityId: 'lead-1',
        },
      ],
    );
    const service = buildService(prisma);

    const { data } = await service.list(user());

    expect((data[0] as any).nextAction).toEqual({
      taskId: 'task-late',
      title: 'Later step',
      dueAt: new Date('2026-12-30T09:00:00.000Z').toISOString(),
      overdue: false,
    });
  });

  it('flags an overdue next action', async () => {
    const prisma = buildPrisma(
      [leadRow({ id: 'lead-1', createdAt: NOW })],
      [
        {
          id: 'task-1',
          title: 'Overdue step',
          dueDate: new Date('2026-12-20T09:00:00.000Z'),
          entityId: 'lead-1',
        },
      ],
    );
    const service = buildService(prisma);

    const { data } = await service.list(user());

    expect((data[0] as any).nextAction.overdue).toBe(true);
  });

  it('leaves nextAction null for a lead with nothing scheduled', async () => {
    const prisma = buildPrisma([leadRow({ id: 'lead-1', createdAt: NOW })], []);
    const service = buildService(prisma);

    const { data } = await service.list(user());

    expect((data[0] as any).nextAction).toBeNull();
  });

  it('batches next-action lookups into one query for the page', async () => {
    const prisma = buildPrisma([
      leadRow({ id: 'lead-1', createdAt: NOW }),
      leadRow({ id: 'lead-2', createdAt: NOW }),
      leadRow({ id: 'lead-3', createdAt: NOW }),
    ]);
    const service = buildService(prisma);

    await service.list(user());

    expect(prisma.task.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: 'Lead',
          entityId: { in: ['lead-1', 'lead-2', 'lead-3'] },
          status: { not: 'DONE' },
        }),
      }),
    );
  });

  it('skips the next-action query entirely on an empty page', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    await service.list(user());

    expect(prisma.task.findMany).not.toHaveBeenCalled();
  });

  describe('scoping', () => {
    it('restricts an agent to their own leads', async () => {
      const prisma = buildPrisma([]);
      const service = buildService(prisma);

      await service.list(user());

      expect(prisma.lead.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ownerId: 'user-agent' }),
        }),
      );
    });

    it('ignores an ownerId filter supplied by an agent', async () => {
      const prisma = buildPrisma([]);
      const service = buildService(prisma);

      await service.list(user(), { ownerId: 'someone-else' });

      const where = prisma.lead.findMany.mock.calls[0][0].where;
      expect(where.ownerId).toBe('user-agent');
    });

    it('honours an ownerId filter for a sales manager', async () => {
      const prisma = buildPrisma([]);
      const service = buildService(prisma);

      await service.list(user('user-manager', ['Sales Manager']), {
        ownerId: 'agent-7',
      });

      const where = prisma.lead.findMany.mock.calls[0][0].where;
      expect(where.ownerId).toBe('agent-7');
    });

    it('does not let a smart list widen an agent’s visibility', async () => {
      const prisma = buildPrisma([]);
      const service = buildService(prisma);

      await service.list(user(), { smartList: 'NEW_UNCONTACTED' });

      const where = prisma.lead.findMany.mock.calls[0][0].where;
      expect(where.ownerId).toBe('user-agent');
      expect(where.status).toBe('NEW');
    });

    it('counts rows with the same filter used to fetch them', async () => {
      const prisma = buildPrisma([]);
      const service = buildService(prisma);

      await service.list(user(), { smartList: 'NEW_UNCONTACTED' });

      expect(prisma.lead.count.mock.calls[0][0].where).toEqual(
        prisma.lead.findMany.mock.calls[0][0].where,
      );
    });
  });

  it('rejects a smart list that does not apply to leads', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    await expect(
      service.list(user(), { smartList: 'HOT_DEALS' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an unknown smart list key', async () => {
    const prisma = buildPrisma([]);
    const service = buildService(prisma);

    await expect(
      service.list(user(), { smartList: 'NOT_A_LIST' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
