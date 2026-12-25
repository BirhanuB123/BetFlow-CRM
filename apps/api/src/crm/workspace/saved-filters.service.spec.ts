import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SavedFiltersService } from './saved-filters.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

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

function buildPrisma() {
  return {
    savedFilter: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }: any) =>
        Promise.resolve({
          id: 'filter-1',
          name: data.name,
          entityType: data.entityType,
          criteria: data.criteria,
          isShared: data.isShared,
        }),
      ),
      update: jest.fn().mockImplementation(({ data }: any) =>
        Promise.resolve({
          id: 'filter-1',
          name: data.name ?? 'Existing',
          entityType: 'Lead',
          criteria: data.criteria ?? {},
          isShared: data.isShared ?? false,
        }),
      ),
      delete: jest.fn().mockResolvedValue({ id: 'filter-1' }),
    },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
  };
}

describe('SavedFiltersService', () => {
  let prisma: ReturnType<typeof buildPrisma>;
  let service: SavedFiltersService;

  beforeEach(() => {
    prisma = buildPrisma();
    service = new SavedFiltersService(prisma as never);
  });

  describe('list', () => {
    it('returns the user’s own filters plus team-shared ones', async () => {
      await service.list(user(), 'Lead');

      expect(prisma.savedFilter.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            entityType: 'Lead',
            OR: [{ userId: 'user-agent' }, { isShared: true }],
          },
        }),
      );
    });

    it('defaults a null criteria column to an empty object', async () => {
      prisma.savedFilter.findMany.mockResolvedValue([
        {
          id: 'f1',
          name: 'Broken',
          entityType: 'Lead',
          criteria: null,
          isShared: false,
        },
      ]);

      const [summary] = await service.list(user(), 'Lead');

      expect(summary.criteria).toEqual({});
    });
  });

  describe('create', () => {
    it('persists a whitelisted criteria object', async () => {
      const result = await service.create(user(), {
        name: '  Hot Bole buyers  ',
        entityType: 'Lead',
        criteria: { q: ' Bole ', smartList: 'no_contact_7d' } as never,
      });

      expect(prisma.savedFilter.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-agent',
            name: 'Hot Bole buyers',
            entityType: 'Lead',
            criteria: { q: 'Bole', smartList: 'NO_CONTACT_7D' },
            isShared: false,
          }),
        }),
      );
      expect(result.name).toBe('Hot Bole buyers');
    });

    it('drops keys that are not part of the filter contract', async () => {
      await service.create(user(), {
        name: 'Injected',
        entityType: 'Lead',
        criteria: {
          q: 'ok',
          // Anything outside the whitelist must never reach the JSON column,
          // because criteria are later spread into a query filter.
          ownerId: 'other-agent',
          deleteEverything: true,
          'nested.path': { $ne: null },
        } as never,
      });

      const stored = prisma.savedFilter.create.mock.calls[0][0].data.criteria;
      expect(Object.keys(stored).sort()).toEqual(['ownerId', 'q']);
    });

    it('rejects an empty criteria object', async () => {
      await expect(
        service.create(user(), {
          name: 'Nothing',
          entityType: 'Lead',
          criteria: {},
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an unknown entityType', async () => {
      await expect(
        service.create(user(), {
          name: 'Bad',
          entityType: 'Invoice' as never,
          criteria: { q: 'x' },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an unknown smart list key', async () => {
      await expect(
        service.create(user(), {
          name: 'Bad list',
          entityType: 'Lead',
          criteria: { smartList: 'EVERYTHING' as never },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a duplicate name for the same user and entity', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue({ id: 'existing' });

      await expect(
        service.create(user(), {
          name: 'Dupe',
          entityType: 'Lead',
          criteria: { q: 'x' },
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('forbids an agent from sharing a filter with the team', async () => {
      await expect(
        service.create(user(), {
          name: 'Team view',
          entityType: 'Lead',
          criteria: { q: 'x' },
          isShared: true,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a sales manager to share a filter', async () => {
      const result = await service.create(
        user('user-manager', ['Sales Manager']),
        {
          name: 'Team view',
          entityType: 'Lead',
          criteria: { q: 'x' },
          isShared: true,
        },
      );

      expect(result.isShared).toBe(true);
    });

    it('writes an audit log entry', async () => {
      await service.create(user(), {
        name: 'Audited',
        entityType: 'Lead',
        criteria: { q: 'x' },
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-agent',
            action: 'saved_filter.created',
            entityType: 'SavedFilter',
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('refuses to edit another user’s filter', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue({
        id: 'filter-1',
        userId: 'someone-else',
        entityType: 'Lead',
        name: 'Theirs',
      });

      await expect(
        service.update(user(), 'filter-1', { name: 'Mine now' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('404s on a missing filter', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue(null);

      await expect(
        service.update(user(), 'nope', { name: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects an update with no changes', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue({
        id: 'filter-1',
        userId: 'user-agent',
        entityType: 'Lead',
        name: 'Mine',
      });

      await expect(
        service.update(user(), 'filter-1', {}),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('remove', () => {
    it('refuses to delete another user’s filter', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue({
        id: 'filter-1',
        userId: 'someone-else',
        name: 'Theirs',
        entityType: 'Lead',
      });

      await expect(service.remove(user(), 'filter-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.savedFilter.delete).not.toHaveBeenCalled();
    });

    it('deletes and audits the user’s own filter', async () => {
      prisma.savedFilter.findFirst.mockResolvedValue({
        id: 'filter-1',
        userId: 'user-agent',
        name: 'Mine',
        entityType: 'Lead',
      });

      const result = await service.remove(user(), 'filter-1');

      expect(result).toEqual({ id: 'filter-1', deleted: true });
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'saved_filter.deleted' }),
        }),
      );
    });
  });
});
