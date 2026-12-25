import { BadRequestException } from '@nestjs/common';
import { UnitMatchService } from './unit-match.service';

function unitRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'unit-1',
    unitNumber: 'B-402',
    type: 'APARTMENT',
    status: 'AVAILABLE',
    price: '4000000.00',
    area: 120,
    floor: {
      floorNumber: 4,
      building: { name: 'Tower B', project: { name: 'Bole Heights' } },
    },
    ...overrides,
  };
}

function buildPrisma(
  visit: Record<string, unknown> | null,
  units: unknown[] = [],
) {
  return {
    siteVisit: { findFirst: jest.fn().mockResolvedValue(visit) },
    unit: { findMany: jest.fn().mockResolvedValue(units) },
  };
}

const VISIT = {
  budgetETB: '4500000.00',
  preferredSqm: '120.00',
  bedroomCount: 3,
  preferredFloor: 'Low Floor (1st - 5th Floor)',
  propertyType: 'Apartment (አፓርታማ)',
  facingDirection: 'East / Sunrise (ምስራቅ - የጠዋት ፀሐይ)',
  purpose: 'Personal Residence (ለኑሮ)',
};

describe('UnitMatchService', () => {
  it('rejects an unsupported entity type', async () => {
    const service = new UnitMatchService(buildPrisma(null) as never);

    await expect(service.forContact('Deal', 'deal-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('returns no preferences when no site visit has been recorded', async () => {
    const prisma = buildPrisma(null);
    const service = new UnitMatchService(prisma as never);

    const result = await service.forContact('Lead', 'lead-1');

    expect(result.preferences).toBeNull();
    expect(result.matches).toEqual([]);
    // Nothing to match against, so inventory is never queried.
    expect(prisma.unit.findMany).not.toHaveBeenCalled();
  });

  it('reads preferences from the most recent visit', async () => {
    const prisma = buildPrisma(VISIT, [unitRow()]);
    const service = new UnitMatchService(prisma as never);

    const result = await service.forContact('Lead', 'lead-1');

    expect(prisma.siteVisit.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { leadId: 'lead-1' },
        orderBy: { date: 'desc' },
      }),
    );
    expect(result.preferences).toMatchObject({
      budgetETB: 4_500_000,
      preferredSqm: 120,
      bedroomCount: 3,
    });
  });

  it('reads the customer side for a contact', async () => {
    const prisma = buildPrisma(VISIT, []);
    const service = new UnitMatchService(prisma as never);

    await service.forContact('Customer', 'cust-1');

    expect(prisma.siteVisit.findFirst.mock.calls[0][0].where).toEqual({
      customerId: 'cust-1',
    });
  });

  it('only offers available units', async () => {
    const prisma = buildPrisma(VISIT, []);
    const service = new UnitMatchService(prisma as never);

    await service.forContact('Lead', 'lead-1');

    expect(prisma.unit.findMany.mock.calls[0][0].where.status).toBe(
      'AVAILABLE',
    );
  });

  it('allows a small stretch above budget so near misses still surface', async () => {
    const prisma = buildPrisma(VISIT, []);
    const service = new UnitMatchService(prisma as never);

    await service.forContact('Lead', 'lead-1');

    // 4,500,000 budget + 10% stretch.
    expect(prisma.unit.findMany.mock.calls[0][0].where.price).toEqual({
      lte: '4950000.00',
    });
  });

  it('scores a unit meeting every preference at 100', async () => {
    const prisma = buildPrisma(VISIT, [unitRow()]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchScore).toBe(100);
    expect(matches[0].matchWarnings).toEqual([]);
    expect(matches[0].matchReasons.length).toBeGreaterThan(0);
  });

  it('explains why a unit matched', async () => {
    const prisma = buildPrisma(VISIT, [unitRow()]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');
    const reasons = matches[0].matchReasons.join(' | ');

    expect(reasons).toContain('budget');
    expect(reasons).toContain('120 m²');
    expect(reasons).toContain('APARTMENT');
  });

  it('warns rather than hides a unit that is over budget', async () => {
    const prisma = buildPrisma(VISIT, [unitRow({ price: '4800000.00' })]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchWarnings.join(' ')).toMatch(/over stated budget/i);
    expect(matches[0].matchScore).toBeLessThan(100);
  });

  it('flags a size mismatch in the right direction', async () => {
    const prisma = buildPrisma(VISIT, [unitRow({ area: 70 })]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchWarnings.join(' ')).toContain(
      'Smaller than requested',
    );
  });

  it('flags a floor outside the preferred band', async () => {
    const prisma = buildPrisma(VISIT, [
      unitRow({
        floor: {
          floorNumber: 14,
          building: { name: 'Tower B', project: { name: 'Bole Heights' } },
        },
      }),
    ]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchWarnings.join(' ')).toContain(
      'outside preferred band',
    );
  });

  it('matches a bare unit type against the visit’s bilingual label', async () => {
    // Visit stores "Apartment (አፓርታማ)"; Unit.type is the bare enum APARTMENT.
    const prisma = buildPrisma(VISIT, [unitRow({ type: 'APARTMENT' })]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchReasons.join(' ')).toContain(
      'Property type matches',
    );
  });

  it('ranks the better fit first', async () => {
    const prisma = buildPrisma(VISIT, [
      unitRow({ id: 'poor', unitNumber: 'C-101', area: 60, type: 'SHOP' }),
      unitRow({ id: 'good', unitNumber: 'B-402' }),
    ]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].unitId).toBe('good');
    expect(matches[0].matchScore).toBeGreaterThan(matches[1].matchScore);
  });

  it('carries the project and building through for display', async () => {
    const prisma = buildPrisma(VISIT, [unitRow()]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0]).toMatchObject({
      projectName: 'Bole Heights',
      buildingName: 'Tower B',
      floorNumber: 4,
    });
  });

  it('skips the budget filter when no budget was captured', async () => {
    const prisma = buildPrisma({ ...VISIT, budgetETB: null }, []);
    const service = new UnitMatchService(prisma as never);

    await service.forContact('Lead', 'lead-1');

    expect(prisma.unit.findMany.mock.calls[0][0].where.price).toBeUndefined();
  });

  it('gives a neutral score when no preference could be tested', async () => {
    const bare = {
      budgetETB: null,
      preferredSqm: null,
      bedroomCount: null,
      preferredFloor: null,
      propertyType: null,
      facingDirection: null,
      purpose: null,
    };
    const prisma = buildPrisma(bare, [unitRow()]);
    const service = new UnitMatchService(prisma as never);

    const { matches } = await service.forContact('Lead', 'lead-1');

    expect(matches[0].matchScore).toBe(50);
  });
});
