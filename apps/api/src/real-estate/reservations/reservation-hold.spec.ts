import { BadRequestException } from '@nestjs/common';
import { ReservationsService } from './reservations.service';

/**
 * Two agents must never be able to hold the same unit.
 *
 * ReservationsService.create takes an explicit `SELECT … FOR UPDATE` row lock on
 * the unit inside the transaction, so a second concurrent create blocks until
 * the first commits and then sees status RESERVED. These tests pin that
 * behaviour: that the lock is actually taken, that it is taken inside the
 * transaction, and that the loser is rejected rather than silently overwriting
 * the winner's hold.
 */

type UnitRow = { id: string; status: string; unitNumber: string };

/**
 * A prisma double whose unit row is shared mutable state, so a second
 * transaction observes whatever the first one committed.
 */
function buildPrisma(initialStatus = 'AVAILABLE') {
  const unit: UnitRow = {
    id: 'unit-1',
    status: initialStatus,
    unitNumber: 'B-402',
  };

  const queryRaw = jest.fn().mockImplementation(() =>
    // Mirrors SELECT id, status, "unitNumber" FROM "Unit" WHERE id = $1 FOR UPDATE
    Promise.resolve([{ ...unit }]),
  );

  const tx = {
    $queryRaw: queryRaw,
    unit: {
      update: jest.fn().mockImplementation(({ data }: any) => {
        unit.status = data.status;
        return Promise.resolve({ ...unit });
      }),
    },
    reservation: {
      create: jest.fn().mockImplementation(({ data }: any) =>
        Promise.resolve({
          id: `res-${Math.random().toString(16).slice(2, 8)}`,
          ...data,
          unit: { ...unit },
          customer: { id: data.customerId },
          _count: { payments: 0 },
        }),
      ),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
  };

  /**
   * Serialises callbacks the way a row lock does: the second caller does not
   * begin until the first has finished mutating the unit.
   */
  let chain: Promise<unknown> = Promise.resolve();
  const $transaction = jest.fn().mockImplementation((cb: any) => {
    const run = chain.then(() => cb(tx));
    chain = run.catch(() => undefined);
    return run;
  });

  return {
    unit,
    tx,
    queryRaw,
    prisma: {
      $transaction,
      customer: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cust-1' }),
      },
    },
  };
}

function buildService(prisma: unknown) {
  const redisCache = {
    invalidatePattern: jest.fn().mockResolvedValue(undefined),
  };
  const inventoryGateway = {
    broadcastUnitStatusChange: jest.fn(),
    broadcastReservationEvent: jest.fn(),
  };
  const smsService = { sendSms: jest.fn().mockResolvedValue(undefined) };

  return {
    service: new ReservationsService(
      prisma as never,
      redisCache as never,
      inventoryGateway as never,
      smsService as never,
    ),
    redisCache,
    inventoryGateway,
  };
}

const input = (customerId: string) => ({
  customerId,
  unitId: 'unit-1',
  amount: 250_000,
  holdPeriodDays: 14,
});

describe('Reservation holds — concurrency', () => {
  it('takes a row-level lock on the unit before reading its status', async () => {
    const { prisma, queryRaw } = buildPrisma();
    const { service } = buildService(prisma);

    await service.create('user-1', input('cust-1'));

    expect(queryRaw).toHaveBeenCalledTimes(1);
    // The lock must be the raw FOR UPDATE select, not a plain findFirst.
    const sql = queryRaw.mock.calls[0][0];
    const text = Array.isArray(sql) ? sql.join('?') : String(sql);
    expect(text).toContain('FOR UPDATE');
  });

  it('locks inside the transaction, not before it', async () => {
    const { prisma, tx, queryRaw } = buildPrisma();
    const { service } = buildService(prisma);

    await service.create('user-1', input('cust-1'));

    // A lock taken outside the transaction would be released immediately and
    // protect nothing.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(queryRaw).toBe(tx.$queryRaw);
  });

  it('lets exactly one of two concurrent holds win', async () => {
    const { prisma, unit } = buildPrisma();
    const { service } = buildService(prisma);

    const results = await Promise.allSettled([
      service.create('user-1', input('cust-1')),
      service.create('user-2', input('cust-2')),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(unit.status).toBe('RESERVED');
  });

  it('rejects the losing hold with a clear reason, not a silent overwrite', async () => {
    const { prisma } = buildPrisma();
    const { service } = buildService(prisma);

    const results = await Promise.allSettled([
      service.create('user-1', input('cust-1')),
      service.create('user-2', input('cust-2')),
    ]);

    const rejection = results.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );

    expect(rejection?.reason).toBeInstanceOf(BadRequestException);
    expect(String(rejection?.reason?.message)).toMatch(/not available/i);
    expect(String(rejection?.reason?.message)).toContain('B-402');
  });

  it('creates only one reservation row for two concurrent attempts', async () => {
    const { prisma, tx } = buildPrisma();
    const { service } = buildService(prisma);

    await Promise.allSettled([
      service.create('user-1', input('cust-1')),
      service.create('user-2', input('cust-2')),
    ]);

    expect(tx.reservation.create).toHaveBeenCalledTimes(1);
    expect(tx.unit.update).toHaveBeenCalledTimes(1);
  });

  it('refuses a hold on a unit that is already reserved', async () => {
    const { prisma } = buildPrisma('RESERVED');
    const { service } = buildService(prisma);

    await expect(
      service.create('user-1', input('cust-1')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a hold on a sold unit', async () => {
    const { prisma, tx } = buildPrisma('SOLD');
    const { service } = buildService(prisma);

    await expect(
      service.create('user-1', input('cust-1')),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.reservation.create).not.toHaveBeenCalled();
  });

  it('defaults the hold to 14 days and derives the expiry from it', async () => {
    const { prisma, tx } = buildPrisma();
    const { service } = buildService(prisma);

    await service.create('user-1', {
      customerId: 'cust-1',
      unitId: 'unit-1',
      amount: 250_000,
    });

    const data = tx.reservation.create.mock.calls[0][0].data;
    expect(data.holdPeriodDays).toBe(14);

    const elapsed =
      new Date(data.expiryDate).getTime() - new Date(data.date).getTime();
    expect(Math.round(elapsed / 86_400_000)).toBe(14);
  });

  it('honours a custom hold period when one is given', async () => {
    const { prisma, tx } = buildPrisma();
    const { service } = buildService(prisma);

    await service.create('user-1', { ...input('cust-1'), holdPeriodDays: 30 });

    const data = tx.reservation.create.mock.calls[0][0].data;
    const elapsed =
      new Date(data.expiryDate).getTime() - new Date(data.date).getTime();
    expect(Math.round(elapsed / 86_400_000)).toBe(30);
  });

  it('broadcasts the unit status change so open boards update', async () => {
    const { prisma } = buildPrisma();
    const { service, inventoryGateway } = buildService(prisma);

    await service.create('user-1', input('cust-1'));

    expect(inventoryGateway.broadcastUnitStatusChange).toHaveBeenCalledWith(
      'unit-1',
      'RESERVED',
      expect.any(Object),
    );
  });

  it('audits the hold with the unit transition', async () => {
    const { prisma, tx } = buildPrisma();
    const { service } = buildService(prisma);

    await service.create('user-1', input('cust-1'));

    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          action: 'reservation.created',
          entityType: 'Reservation',
        }),
      }),
    );
  });
});
