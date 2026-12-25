import { BadRequestException } from '@nestjs/common';
import { SearchService } from './search.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

function user(
  permissions: string[] = ['leads.manage', 'inventory.manage'],
  roles: string[] = ['Agent'],
  id = 'user-agent',
): AuthenticatedUser {
  return { id, email: `${id}@betflow.test`, roles, permissions };
}

function buildPrisma(
  overrides: Partial<
    Record<'lead' | 'customer' | 'deal' | 'unit', unknown[]>
  > = {},
) {
  const model = (key: 'lead' | 'customer' | 'deal' | 'unit') => ({
    findMany: jest.fn().mockResolvedValue(overrides[key] ?? []),
    count: jest.fn().mockResolvedValue((overrides[key] ?? []).length),
  });

  return {
    lead: model('lead'),
    customer: model('customer'),
    deal: model('deal'),
    unit: model('unit'),
  };
}

describe('SearchService', () => {
  describe('validation', () => {
    it('rejects a query shorter than two characters', async () => {
      const service = new SearchService(buildPrisma() as never);

      await expect(service.search(user(), 'a')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an over-long query', async () => {
      const service = new SearchService(buildPrisma() as never);

      await expect(
        service.search(user(), 'x'.repeat(121)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('permissions', () => {
    it('omits units when the user lacks inventory.manage', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      const result = await service.search(user(['leads.manage']), 'Abebe');

      expect(prisma.unit.findMany).not.toHaveBeenCalled();
      expect(result.deniedKinds).toEqual(['UNIT']);
      expect(result.counts.UNIT).toBe(0);
    });

    it('omits contacts when the user lacks leads.manage', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      const result = await service.search(user(['inventory.manage']), 'B-402');

      expect(prisma.lead.findMany).not.toHaveBeenCalled();
      expect(prisma.customer.findMany).not.toHaveBeenCalled();
      expect(prisma.deal.findMany).not.toHaveBeenCalled();
      expect(result.deniedKinds).toEqual(['LEAD', 'CUSTOMER', 'DEAL']);
    });

    it('never returns a record the user could not open', async () => {
      const prisma = buildPrisma({
        unit: [
          {
            id: 'unit-1',
            unitNumber: 'B-402',
            type: 'APARTMENT',
            status: 'AVAILABLE',
            floor: null,
          },
        ],
      });
      const service = new SearchService(prisma as never);

      const result = await service.search(user(['leads.manage']), 'B-402');

      expect(result.results).toEqual([]);
    });
  });

  describe('phone queries', () => {
    it('matches on subscriber digits regardless of typed format', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      for (const typed of ['0911223344', '+251911223344', '251911223344']) {
        prisma.lead.findMany.mockClear();
        await service.search(user(), typed);

        const where = prisma.lead.findMany.mock.calls[0][0].where;
        expect(where.phone).toEqual({ contains: '911223344' });
      }
    });

    it('reports that the query was read as a phone number', async () => {
      const service = new SearchService(buildPrisma() as never);

      const result = await service.search(user(), '0911223344');

      expect(result.phoneQuery).toBe(true);
    });

    it('skips deals on a phone query, since deals carry no phone', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      await service.search(user(), '0911223344');

      expect(prisma.deal.findMany).not.toHaveBeenCalled();
    });

    it('searches names rather than phone for a text query', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      await service.search(user(), 'Abebe');

      const where = prisma.lead.findMany.mock.calls[0][0].where;
      expect(where.phone).toBeUndefined();
      expect(Array.isArray(where.OR)).toBe(true);
      expect(prisma.deal.findMany).toHaveBeenCalled();
    });
  });

  describe('scoping', () => {
    it('restricts lead results to the agent who owns them', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      await service.search(user(), 'Abebe');

      expect(prisma.lead.findMany.mock.calls[0][0].where.ownerId).toBe(
        'user-agent',
      );
    });

    it('lets a sales manager search the whole team', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      await service.search(
        user(['leads.manage'], ['Sales Manager'], 'user-manager'),
        'Abebe',
      );

      expect(prisma.lead.findMany.mock.calls[0][0].where).not.toHaveProperty(
        'ownerId',
      );
    });
  });

  describe('result shaping', () => {
    it('builds a routable row per kind', async () => {
      const prisma = buildPrisma({
        lead: [
          {
            id: 'lead-1',
            firstName: 'Abebe',
            lastName: 'Kebede',
            company: 'Addis Realty',
            email: null,
            phone: '+251911223344',
            status: 'NEW',
          },
        ],
        customer: [
          {
            id: 'cust-1',
            firstName: 'Saron',
            lastName: 'Taddesse',
            email: null,
            phone: '+251922334455',
            account: { name: 'Taddesse Holdings' },
          },
        ],
        deal: [
          {
            id: 'deal-1',
            name: 'Penthouse deal',
            stage: { name: 'Proposal' },
            customer: {
              firstName: 'Saron',
              lastName: 'Taddesse',
              phone: '+251922334455',
            },
          },
        ],
        unit: [
          {
            id: 'unit-1',
            unitNumber: 'B-402',
            type: 'APARTMENT',
            status: 'AVAILABLE',
            floor: {
              floorNumber: 4,
              building: { name: 'Tower B', project: { name: 'Bole Heights' } },
            },
          },
        ],
      });
      const service = new SearchService(prisma as never);

      const { results } = await service.search(user(), 'Abebe');
      const byKind = Object.fromEntries(results.map((r) => [r.kind, r]));

      expect(byKind.LEAD).toMatchObject({
        id: 'LEAD:lead-1',
        title: 'Abebe Kebede',
        subtitle: 'Addis Realty',
        href: '/pipeline?tab=leads',
      });
      expect(byKind.CUSTOMER).toMatchObject({
        title: 'Saron Taddesse',
        subtitle: 'Taddesse Holdings',
        href: '/customers/cust-1',
      });
      expect(byKind.DEAL).toMatchObject({
        title: 'Penthouse deal',
        href: '/deals/deal-1',
      });
      expect(byKind.UNIT).toMatchObject({
        title: 'Unit B-402',
        subtitle: 'Bole Heights · Tower B',
        matchedOn: 'UNIT_NUMBER',
      });
    });

    it('surfaces the matched phone on a phone query', async () => {
      const prisma = buildPrisma({
        lead: [
          {
            id: 'lead-1',
            firstName: 'Abebe',
            lastName: 'Kebede',
            company: null,
            email: null,
            phone: '+251911223344',
            status: 'NEW',
          },
        ],
      });
      const service = new SearchService(prisma as never);

      const { results } = await service.search(user(), '0911223344');

      expect(results[0].matchedOn).toBe('PHONE');
      expect(results[0].matchedValue).toBe('+251911223344');
    });

    it('caps rows per kind so one kind cannot crowd out the rest', async () => {
      const prisma = buildPrisma();
      const service = new SearchService(prisma as never);

      await service.search(user(), 'Abebe', 3);

      expect(prisma.lead.findMany.mock.calls[0][0].take).toBe(3);
      expect(prisma.unit.findMany.mock.calls[0][0].take).toBe(3);
    });
  });
});
