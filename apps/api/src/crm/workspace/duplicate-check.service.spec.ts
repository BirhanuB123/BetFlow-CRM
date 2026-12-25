import { DuplicateCheckService } from './duplicate-check.service';

function buildPrisma(leads: unknown[] = [], customers: unknown[] = []) {
  return {
    lead: { findMany: jest.fn().mockResolvedValue(leads) },
    customer: { findMany: jest.fn().mockResolvedValue(customers) },
  };
}

describe('DuplicateCheckService', () => {
  it('returns no matches for an empty or too-short phone', async () => {
    const prisma = buildPrisma();
    const service = new DuplicateCheckService(prisma as never);

    for (const input of [undefined, '', '09']) {
      const result = await service.byPhone(input);
      expect(result.matches).toEqual([]);
    }
    expect(prisma.lead.findMany).not.toHaveBeenCalled();
  });

  it('searches on subscriber digits so any typed format matches', async () => {
    const prisma = buildPrisma();
    const service = new DuplicateCheckService(prisma as never);

    await service.byPhone('0911223344');

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ phone: { contains: '911223344' } }),
      }),
    );
    expect(prisma.customer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ phone: { contains: '911223344' } }),
      }),
    );
  });

  it('reports the normalized form it compared as', async () => {
    const service = new DuplicateCheckService(buildPrisma() as never);

    const result = await service.byPhone('0911223344');

    expect(result.normalizedPhone).toBe('+251911223344');
  });

  it('excludes already-converted leads, which live on as contacts', async () => {
    const prisma = buildPrisma();
    const service = new DuplicateCheckService(prisma as never);

    await service.byPhone('0911223344');

    expect(prisma.lead.findMany.mock.calls[0][0].where.convertedAt).toBeNull();
  });

  it('returns leads and contacts with a route to open them', async () => {
    const prisma = buildPrisma(
      [
        {
          id: 'lead-1',
          firstName: 'Abebe',
          lastName: 'Kebede',
          phone: '+251911223344',
          status: 'QUALIFIED',
          owner: { firstName: 'Birhanu', lastName: 'B' },
        },
      ],
      [
        {
          id: 'cust-1',
          firstName: 'Saron',
          lastName: 'Taddesse',
          phone: '+251911223344',
        },
      ],
    );
    const service = new DuplicateCheckService(prisma as never);

    const { matches } = await service.byPhone('+251911223344');

    expect(matches).toHaveLength(2);
    expect(matches[0]).toEqual({
      kind: 'LEAD',
      entityId: 'lead-1',
      name: 'Abebe Kebede',
      phone: '+251911223344',
      status: 'QUALIFIED',
      ownerName: 'Birhanu B',
      href: '/pipeline?tab=leads',
    });
    expect(matches[1]).toMatchObject({
      kind: 'CUSTOMER',
      href: '/customers/cust-1',
      status: null,
    });
  });

  it('handles an unassigned lead without an owner', async () => {
    const prisma = buildPrisma([
      {
        id: 'lead-1',
        firstName: 'Abebe',
        lastName: 'Kebede',
        phone: '+251911223344',
        status: 'NEW',
        owner: null,
      },
    ]);
    const service = new DuplicateCheckService(prisma as never);

    const { matches } = await service.byPhone('0911223344');

    expect(matches[0].ownerName).toBeNull();
  });

  it('caps how many matches it reports', async () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      id: `lead-${i}`,
      firstName: 'Lead',
      lastName: String(i),
      phone: '+251911223344',
      status: 'NEW',
      owner: null,
    }));
    const service = new DuplicateCheckService(
      buildPrisma(many, [
        {
          id: 'cust-1',
          firstName: 'Saron',
          lastName: 'Taddesse',
          phone: '+251911223344',
        },
      ]) as never,
    );

    const { matches } = await service.byPhone('0911223344');

    expect(matches).toHaveLength(5);
  });
});
