import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  classifyLeadOrigin,
  getTransliteratedVariants,
  normalizePhone,
  type ContactOption,
  type NextAction,
  type PaginatedResponse,
  type SmartListSummary,
  type SmartListsResponse,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import { CreateCustomerInput, UpdateCustomerInput } from './customers.types';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import { SavedFiltersService } from '../workspace/saved-filters.service';
import {
  SMART_LISTS_BY_ENTITY,
  assertSmartListApplies,
  customerSmartListWhere,
  parseSmartListKey,
} from '../workspace/smart-lists';
import { seesWholeTeam } from '../workspace/workspace.scope';

const customerInclude = {
  account: { select: { id: true, name: true } },
  _count: { select: { deals: true, contracts: true, reservations: true } },
} as const;

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

export type ListCustomersOptions = {
  search?: string;
  accountId?: string;
  smartList?: string;
  page?: number;
  limit?: number;
};

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly savedFilters: SavedFiltersService,
  ) {}

  /**
   * Paginated customers for the table and smart-list views, each row carrying
   * the next action agreed on it.
   *
   * Customer has no owner column, so unlike leads this list is not scoped per
   * agent — every signed-in user with leads.manage sees the same contacts. See
   * the Phase 0 tenancy finding; narrowing this needs an owner relation first.
   */
  async list(
    user: AuthenticatedUser,
    options: ListCustomersOptions = {},
  ): Promise<PaginatedResponse<unknown>> {
    const now = new Date();
    const page = Math.max(1, Math.trunc(options.page ?? 1));
    const limit = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Math.trunc(options.limit ?? DEFAULT_PAGE_SIZE)),
    );

    const where = this.buildWhere(options, now);

    const [total, customers] = await Promise.all([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        include: customerInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const nextActions = await this.loadNextActions(
      customers.map((c) => c.id),
      now,
    );

    const data = customers.map((c) => ({
      ...c,
      diasporaTag: classifyLeadOrigin(c.phone),
      nextAction: nextActions.get(c.id) ?? null,
    }));

    return { data, total, page, limit };
  }

  /** Lightweight id/name/phone rows for dropdowns. */
  async listOptions(): Promise<ContactOption[]> {
    return this.prisma.customer.findMany({
      select: { id: true, firstName: true, lastName: true, phone: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
  }

  /** Built-in smart lists with live counts, plus the user's saved filters. */
  async smartLists(user: AuthenticatedUser): Promise<SmartListsResponse> {
    const now = new Date();
    const keys = SMART_LISTS_BY_ENTITY.Customer;

    const counts = await Promise.all(
      keys.map((key) =>
        this.prisma.customer.count({
          where: customerSmartListWhere(key, now),
        }),
      ),
    );

    const lists: SmartListSummary[] = keys.map((key, index) => ({
      key,
      count: counts[index],
    }));

    return {
      entityType: 'Customer',
      lists,
      saved: await this.savedFilters.list(user, 'Customer'),
      scopedToTeam: seesWholeTeam(user),
    };
  }

  private buildWhere(
    options: ListCustomersOptions,
    now: Date,
  ): Prisma.CustomerWhereInput {
    const where: Prisma.CustomerWhereInput = {};

    if (options.smartList) {
      const key = parseSmartListKey(options.smartList);
      assertSmartListApplies(key, 'Customer');
      Object.assign(where, customerSmartListWhere(key, now));
    }

    if (options.accountId?.trim()) {
      where.accountId = options.accountId.trim();
    }

    if (options.search?.trim()) {
      const variants = getTransliteratedVariants(options.search);
      where.OR = variants.flatMap((term) => [
        { firstName: { contains: term, mode: 'insensitive' } },
        { lastName: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term, mode: 'insensitive' } },
      ]);
    }

    return where;
  }

  /** Batched: tasks link generically by entityType/entityId, not a relation. */
  private async loadNextActions(
    customerIds: string[],
    now: Date,
  ): Promise<Map<string, NextAction>> {
    const map = new Map<string, NextAction>();
    if (customerIds.length === 0) return map;

    const tasks = await this.prisma.task.findMany({
      where: {
        entityType: 'Customer',
        entityId: { in: customerIds },
        status: { not: 'DONE' },
      },
      select: { id: true, title: true, dueDate: true, entityId: true },
      orderBy: { dueDate: 'asc' },
    });

    for (const task of tasks) {
      if (!task.entityId || map.has(task.entityId)) continue;
      map.set(task.entityId, {
        taskId: task.id,
        title: task.title,
        dueAt: task.dueDate ? task.dueDate.toISOString() : null,
        overdue: task.dueDate ? task.dueDate.getTime() < now.getTime() : false,
      });
    }

    return map;
  }

  async get(id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id },
      include: {
        account: { select: { id: true, name: true } },
        deals: {
          select: {
            id: true,
            name: true,
            value: true,
            createdAt: true,
            stage: { select: { id: true, name: true, probability: true } },
            unit: { select: { id: true, unitNumber: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        contracts: {
          select: {
            id: true,
            totalAmt: true,
            status: true,
            startDate: true,
            unit: { select: { id: true, unitNumber: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        reservations: {
          select: {
            id: true,
            amount: true,
            status: true,
            date: true,
            unit: { select: { id: true, unitNumber: true } },
          },
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(`Customer ${id} was not found`);
    }

    // Load historical interactions & payments linked to the customer
    const [payments, siteVisits, meetings, callLogs, notes, documents] =
      await Promise.all([
        this.prisma.payment.findMany({
          where: {
            OR: [
              { contract: { customerId: id } },
              { reservation: { customerId: id } },
            ],
          },
          select: {
            id: true,
            amount: true,
            method: true,
            status: true,
            date: true,
            contractId: true,
            reservationId: true,
          },
          orderBy: { date: 'desc' },
        }),
        this.prisma.siteVisit.findMany({
          where: { customerId: id },
          orderBy: { date: 'desc' },
        }),
        this.prisma.meeting.findMany({
          where: { customerId: id },
          orderBy: { date: 'desc' },
        }),
        this.prisma.callLog.findMany({
          where: { customerId: id },
          orderBy: { dueDate: 'desc' },
        }),
        this.prisma.note.findMany({
          where: { entityType: 'Customer', entityId: id },
          include: {
            author: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.document.findMany({
          where: { entityType: 'Customer', entityId: id },
          orderBy: { uploadedAt: 'desc' },
        }),
      ]);

    return {
      ...customer,
      siteVisits,
      meetings,
      callLogs,
      notes,
      documents,
      payments,
    };
  }

  async create(userId: string, input: CreateCustomerInput) {
    const firstName = input.firstName?.trim();
    const lastName = input.lastName?.trim();

    if (!firstName || !lastName) {
      throw new BadRequestException('firstName and lastName are required');
    }

    if (input.accountId) {
      await this.assertAccountExists(input.accountId);
    }

    const normalizedPhone = normalizePhone(input.phone);
    if (normalizedPhone) {
      const existing = await this.prisma.customer.findFirst({
        where: {
          OR: [{ phone: normalizedPhone }, { phone: input.phone?.trim() }],
        },
      });

      if (existing) {
        throw new BadRequestException(
          `Duplicate customer detected: A customer with phone ${normalizedPhone} already exists (${existing.firstName} ${existing.lastName}).`,
        );
      }
    }

    const customer = await this.prisma.customer.create({
      data: {
        firstName,
        lastName,
        email: input.email?.trim() || null,
        phone: normalizedPhone || input.phone?.trim() || null,
        title: input.title?.trim() || null,
        accountId: input.accountId || null,
      },
      include: customerInclude,
    });

    await this.recordAudit(userId, 'customer.created', customer.id);

    return {
      ...customer,
      diasporaTag: classifyLeadOrigin(customer.phone),
    };
  }

  async update(userId: string, id: string, input: UpdateCustomerInput) {
    const existing = await this.prisma.customer.findFirst({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Customer ${id} was not found`);
    }

    const data: Record<string, unknown> = {};
    if (input.firstName !== undefined) {
      const firstName = input.firstName.trim();
      if (!firstName)
        throw new BadRequestException('firstName cannot be empty');
      data.firstName = firstName;
    }
    if (input.lastName !== undefined) {
      const lastName = input.lastName.trim();
      if (!lastName) throw new BadRequestException('lastName cannot be empty');
      data.lastName = lastName;
    }
    if (input.email !== undefined) data.email = input.email?.trim() || null;
    if (input.phone !== undefined) data.phone = input.phone?.trim() || null;
    if (input.title !== undefined) data.title = input.title?.trim() || null;
    if (input.accountId !== undefined) {
      if (input.accountId) {
        await this.assertAccountExists(input.accountId);
      }
      data.accountId = input.accountId || null;
    }

    const customer = await this.prisma.customer.update({
      where: { id },
      data,
      include: customerInclude,
    });

    await this.recordAudit(userId, 'customer.updated', customer.id);

    return customer;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.customer.findFirst({
      where: { id },
      include: { _count: { select: { deals: true, contracts: true } } },
    });

    if (!existing) {
      throw new NotFoundException(`Customer ${id} was not found`);
    }

    if (existing._count.deals > 0 || existing._count.contracts > 0) {
      throw new BadRequestException(
        'Cannot delete a customer with linked deals or contracts',
      );
    }

    await this.prisma.customer.delete({ where: { id } });
    await this.recordAudit(userId, 'customer.deleted', id);

    return { id, deleted: true };
  }

  private async assertAccountExists(accountId: string) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId },
      select: { id: true },
    });
    if (!account) {
      throw new BadRequestException(`Account ${accountId} was not found`);
    }
  }

  private recordAudit(userId: string, action: string, entityId: string) {
    return this.prisma.auditLog.create({
      data: { userId, action, entityType: 'Customer', entityId },
    });
  }
}
