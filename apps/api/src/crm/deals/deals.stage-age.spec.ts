import { STALE_DEAL_DAYS } from '@betflow/shared';
import { DealsService } from './deals.service';

const NOW = new Date('2026-12-25T12:00:00.000Z');

function dealRow(id: string, createdAt: Date) {
  return {
    id,
    name: `Deal ${id}`,
    value: '4500000.00',
    stageId: 'stage-1',
    customerId: 'cust-1',
    accountId: null,
    unitId: null,
    createdAt,
    stage: { id: 'stage-1', name: 'Proposal', order: 3, probability: 60 },
    customer: { id: 'cust-1', firstName: 'Abebe', lastName: 'Kebede' },
    account: null,
    unit: null,
  };
}

function buildPrisma(deals: unknown[], auditLogs: unknown[] = []) {
  return {
    deal: { findMany: jest.fn().mockResolvedValue(deals) },
    auditLog: { findMany: jest.fn().mockResolvedValue(auditLogs) },
  };
}

describe('DealsService.list — days in stage', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('falls back to creation time for a deal that never moved', async () => {
    const prisma = buildPrisma([
      dealRow('deal-1', new Date('2026-12-20T12:00:00.000Z')),
    ]);
    const service = new DealsService(prisma as never);

    const [deal] = await service.list();

    expect(deal.stageEnteredAt).toBe('2026-12-20T12:00:00.000Z');
    expect(deal.daysInStage).toBe(5);
  });

  it('uses the most recent stage move when one exists', async () => {
    const prisma = buildPrisma(
      [dealRow('deal-1', new Date('2026-11-01T12:00:00.000Z'))],
      [
        {
          entityId: 'deal-1',
          createdAt: new Date('2026-12-23T12:00:00.000Z'),
        },
        {
          entityId: 'deal-1',
          createdAt: new Date('2026-12-10T12:00:00.000Z'),
        },
      ],
    );
    const service = new DealsService(prisma as never);

    const [deal] = await service.list();

    // The newest move wins, not the creation date or an older move.
    expect(deal.stageEnteredAt).toBe('2026-12-23T12:00:00.000Z');
    expect(deal.daysInStage).toBe(2);
  });

  it('marks a deal stale once it passes the threshold', async () => {
    const stale = new Date(NOW.getTime() - STALE_DEAL_DAYS * 86_400_000 - 1000);
    const prisma = buildPrisma([dealRow('deal-1', stale)]);
    const service = new DealsService(prisma as never);

    const [deal] = await service.list();

    expect(deal.daysInStage).toBeGreaterThanOrEqual(STALE_DEAL_DAYS);
    expect(deal.isStale).toBe(true);
  });

  it('does not mark a deal stale a day short of the threshold', async () => {
    const fresh = new Date(NOW.getTime() - (STALE_DEAL_DAYS - 1) * 86_400_000);
    const prisma = buildPrisma([dealRow('deal-1', fresh)]);
    const service = new DealsService(prisma as never);

    const [deal] = await service.list();

    expect(deal.daysInStage).toBe(STALE_DEAL_DAYS - 1);
    expect(deal.isStale).toBe(false);
  });

  it('never reports a negative age for a future timestamp', async () => {
    const prisma = buildPrisma([
      dealRow('deal-1', new Date('2027-01-01T12:00:00.000Z')),
    ]);
    const service = new DealsService(prisma as never);

    const [deal] = await service.list();

    expect(deal.daysInStage).toBe(0);
  });

  it('reads stage history in one batched query for the whole list', async () => {
    const prisma = buildPrisma([
      dealRow('deal-1', NOW),
      dealRow('deal-2', NOW),
      dealRow('deal-3', NOW),
    ]);
    const service = new DealsService(prisma as never);

    await service.list();

    expect(prisma.auditLog.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          entityType: 'Deal',
          entityId: { in: ['deal-1', 'deal-2', 'deal-3'] },
          action: 'deal.stage_changed',
        }),
      }),
    );
  });

  it('skips the history query entirely for an empty pipeline', async () => {
    const prisma = buildPrisma([]);
    const service = new DealsService(prisma as never);

    const deals = await service.list();

    expect(deals).toEqual([]);
    expect(prisma.auditLog.findMany).not.toHaveBeenCalled();
  });

  it('keeps each deal on its own stage history', async () => {
    const prisma = buildPrisma(
      [
        dealRow('deal-1', new Date('2026-11-01T12:00:00.000Z')),
        dealRow('deal-2', new Date('2026-11-01T12:00:00.000Z')),
      ],
      [
        {
          entityId: 'deal-2',
          createdAt: new Date('2026-12-24T12:00:00.000Z'),
        },
      ],
    );
    const service = new DealsService(prisma as never);

    const [first, second] = await service.list();

    // deal-1 has no move, so it keeps its creation date.
    expect(first.stageEnteredAt).toBe('2026-11-01T12:00:00.000Z');
    expect(second.stageEnteredAt).toBe('2026-12-24T12:00:00.000Z');
    expect(second.daysInStage).toBe(1);
  });
});
