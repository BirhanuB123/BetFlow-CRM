import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  SAVED_FILTER_ENTITIES,
  SMART_LIST_KEYS,
  type CreateSavedFilterInput,
  type SavedFilterCriteria,
  type SavedFilterEntity,
  type SavedFilterSummary,
  type SmartListKey,
  type UpdateSavedFilterInput,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import { seesWholeTeam } from './workspace.scope';

const MAX_NAME_LENGTH = 60;
const MAX_QUERY_LENGTH = 120;

/**
 * Array.includes does not narrow its argument, so these predicates do the
 * narrowing explicitly — an inline `as` cast here reads as redundant to the
 * linter while still being load-bearing for the compiler.
 */
function isSmartListKey(value: string): value is SmartListKey {
  return (SMART_LIST_KEYS as readonly string[]).includes(value);
}

function isSavedFilterEntity(value: string): value is SavedFilterEntity {
  return (SAVED_FILTER_ENTITIES as readonly string[]).includes(value);
}

type SavedFilterRow = {
  id: string;
  name: string;
  entityType: string;
  criteria: unknown;
  isShared: boolean;
};

@Injectable()
export class SavedFiltersService {
  constructor(private readonly prisma: PrismaService) {}

  /** A user's own saved views plus any a manager has shared with the team. */
  async list(
    user: AuthenticatedUser,
    entityType: SavedFilterEntity,
  ): Promise<SavedFilterSummary[]> {
    const rows = await this.prisma.savedFilter.findMany({
      where: {
        entityType,
        OR: [{ userId: user.id }, { isShared: true }],
      },
      select: {
        id: true,
        name: true,
        entityType: true,
        criteria: true,
        isShared: true,
      },
      orderBy: [{ isShared: 'asc' }, { name: 'asc' }],
    });

    return rows.map((row) => this.toSummary(row));
  }

  async create(
    user: AuthenticatedUser,
    input: CreateSavedFilterInput,
  ): Promise<SavedFilterSummary> {
    const name = this.normalizeName(input.name);
    const entityType = this.normalizeEntity(input.entityType);
    const criteria = this.normalizeCriteria(input.criteria);

    // Only managers and above may publish a view to the whole team.
    const isShared = Boolean(input.isShared);
    if (isShared && !seesWholeTeam(user)) {
      throw new ForbiddenException(
        'Only managers and administrators can share a saved filter with the team',
      );
    }

    const duplicate = await this.prisma.savedFilter.findFirst({
      where: { userId: user.id, entityType, name },
      select: { id: true },
    });
    if (duplicate) {
      throw new BadRequestException(
        `You already have a saved filter named "${name}" for ${entityType}`,
      );
    }

    const created = await this.prisma.savedFilter.create({
      data: {
        userId: user.id,
        name,
        entityType,
        criteria,
        isShared,
      },
      select: {
        id: true,
        name: true,
        entityType: true,
        criteria: true,
        isShared: true,
      },
    });

    await this.recordAudit(user.id, 'saved_filter.created', created.id, {
      name,
      entityType,
    });

    return this.toSummary(created);
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    input: UpdateSavedFilterInput,
  ): Promise<SavedFilterSummary> {
    const existing = await this.prisma.savedFilter.findFirst({
      where: { id },
      select: { id: true, userId: true, entityType: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException(`Saved filter ${id} was not found`);
    }
    this.assertOwned(user, existing.userId);

    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = this.normalizeName(input.name);
    if (input.criteria !== undefined) {
      data.criteria = this.normalizeCriteria(input.criteria);
    }
    if (input.isShared !== undefined) {
      if (input.isShared && !seesWholeTeam(user)) {
        throw new ForbiddenException(
          'Only managers and administrators can share a saved filter with the team',
        );
      }
      data.isShared = input.isShared;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No changes supplied');
    }

    const updated = await this.prisma.savedFilter.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        entityType: true,
        criteria: true,
        isShared: true,
      },
    });

    await this.recordAudit(user.id, 'saved_filter.updated', id, {
      name: updated.name,
      entityType: updated.entityType,
    });

    return this.toSummary(updated);
  }

  async remove(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.savedFilter.findFirst({
      where: { id },
      select: { id: true, userId: true, name: true, entityType: true },
    });
    if (!existing) {
      throw new NotFoundException(`Saved filter ${id} was not found`);
    }
    this.assertOwned(user, existing.userId);

    await this.prisma.savedFilter.delete({ where: { id } });
    await this.recordAudit(user.id, 'saved_filter.deleted', id, {
      name: existing.name,
      entityType: existing.entityType,
    });

    return { id, deleted: true };
  }

  /** A shared filter is readable by all but editable only by its author. */
  private assertOwned(user: AuthenticatedUser, ownerId: string) {
    if (ownerId !== user.id) {
      throw new ForbiddenException(
        'You can only change saved filters that you created',
      );
    }
  }

  private normalizeName(value: string | undefined): string {
    const name = value?.trim();
    if (!name) throw new BadRequestException('name is required');
    if (name.length > MAX_NAME_LENGTH) {
      throw new BadRequestException(
        `name must be ${MAX_NAME_LENGTH} characters or fewer`,
      );
    }
    return name;
  }

  private normalizeEntity(value: string | undefined): SavedFilterEntity {
    if (!value || !isSavedFilterEntity(value)) {
      throw new BadRequestException(
        `entityType must be one of: ${SAVED_FILTER_ENTITIES.join(', ')}`,
      );
    }
    return value;
  }

  /**
   * Criteria are persisted as JSON, so whitelist the keys rather than storing
   * whatever the client sends — this is user-supplied data going into a column
   * that is later spread into a query filter.
   */
  private normalizeCriteria(
    input: SavedFilterCriteria | undefined,
  ): SavedFilterCriteria {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('criteria must be an object');
    }

    const criteria: SavedFilterCriteria = {};

    if (input.q !== undefined && input.q !== null) {
      const q = String(input.q).trim();
      if (q.length > MAX_QUERY_LENGTH) {
        throw new BadRequestException(
          `criteria.q must be ${MAX_QUERY_LENGTH} characters or fewer`,
        );
      }
      if (q) criteria.q = q;
    }

    for (const key of ['status', 'sourceId', 'ownerId'] as const) {
      const value = input[key];
      if (value !== undefined && value !== null && String(value).trim()) {
        criteria[key] = String(value).trim();
      }
    }

    if (input.smartList !== undefined && input.smartList !== null) {
      const upper = String(input.smartList).trim().toUpperCase();
      if (!isSmartListKey(upper)) {
        throw new BadRequestException(
          `criteria.smartList must be one of: ${SMART_LIST_KEYS.join(', ')}`,
        );
      }
      criteria.smartList = upper;
    }

    if (Object.keys(criteria).length === 0) {
      throw new BadRequestException(
        'criteria must contain at least one filter',
      );
    }

    return criteria;
  }

  private toSummary(row: SavedFilterRow): SavedFilterSummary {
    return {
      id: row.id,
      name: row.name,
      entityType: row.entityType as SavedFilterEntity,
      criteria: row.criteria ?? {},
      isShared: row.isShared,
    };
  }

  private recordAudit(
    userId: string,
    action: string,
    entityId: string,
    newValues?: Record<string, string>,
  ) {
    return this.prisma.auditLog.create({
      data: { userId, action, entityType: 'SavedFilter', entityId, newValues },
    });
  }
}
