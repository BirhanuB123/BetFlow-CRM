import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { STALE_DEAL_DAYS } from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import { CreateDealInput, UpdateDealInput } from './deals.types';

const dealInclude = {
  stage: { select: { id: true, name: true, order: true, probability: true } },
  customer: { select: { id: true, firstName: true, lastName: true } },
  account: { select: { id: true, name: true } },
  unit: { select: { id: true, unitNumber: true, type: true } },
} as const;

@Injectable()
export class DealsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Pipeline deals, each annotated with how long it has sat in its current
   * stage so the board can mark deals going cold.
   *
   * Stage entry time is derived from the `deal.stage_changed` audit entries that
   * moveStage already writes, rather than a new column — one batched query over
   * the whole list, no migration, and it stays correct for deals that moved
   * before this was added.
   */
  async list() {
    const deals = await this.prisma.deal.findMany({
      where: {},
      include: dealInclude,
      orderBy: { createdAt: 'desc' },
    });

    const stageEntry = await this.loadStageEntryTimes(
      deals.map((deal) => deal.id),
    );
    const now = Date.now();

    return deals.map((deal) => {
      const enteredAt = stageEntry.get(deal.id) ?? deal.createdAt;
      const daysInStage = Math.max(
        0,
        Math.floor((now - enteredAt.getTime()) / 86_400_000),
      );

      return {
        ...deal,
        stageEnteredAt: enteredAt.toISOString(),
        daysInStage,
        isStale: daysInStage >= STALE_DEAL_DAYS,
      };
    });
  }

  /** Most recent stage move per deal, in one query for the whole page. */
  private async loadStageEntryTimes(
    dealIds: string[],
  ): Promise<Map<string, Date>> {
    const map = new Map<string, Date>();
    if (dealIds.length === 0) return map;

    const logs = await this.prisma.auditLog.findMany({
      where: {
        entityType: 'Deal',
        entityId: { in: dealIds },
        action: 'deal.stage_changed',
      },
      select: { entityId: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });

    for (const log of logs) {
      if (!map.has(log.entityId)) map.set(log.entityId, log.createdAt);
    }

    return map;
  }

  listStages() {
    return this.prisma.dealStage.findMany({
      where: {},
      select: { id: true, name: true, order: true, probability: true },
      orderBy: { order: 'asc' },
    });
  }

  async create(userId: string, input: CreateDealInput) {
    const name = input.name?.trim();
    if (!name) {
      throw new BadRequestException('name is required');
    }

    const value = this.normalizeValue(input.value);

    if (!input.stageId) throw new BadRequestException('stageId is required');
    if (!input.customerId)
      throw new BadRequestException('customerId is required');

    await this.assertStageExists(input.stageId);
    await this.assertCustomerExists(input.customerId);
    if (input.accountId) {
      await this.assertAccountExists(input.accountId);
    }
    if (input.unitId) {
      await this.assertUnitExists(input.unitId);
    }

    // Prefer explicit accountId; otherwise inherit from the contact when present.
    let accountId = input.accountId || null;
    if (!accountId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: input.customerId },
        select: { accountId: true },
      });
      accountId = customer?.accountId ?? null;
    }

    const deal = await this.prisma.deal.create({
      data: {
        name,
        value,
        stageId: input.stageId,
        customerId: input.customerId,
        accountId,
        unitId: input.unitId || null,
      },
      include: dealInclude,
    });

    await this.recordAudit(userId, 'deal.created', deal.id);

    return deal;
  }

  async update(userId: string, id: string, input: UpdateDealInput) {
    const existing = await this.prisma.deal.findFirst({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Deal ${id} was not found`);
    }

    if (input.stageId) {
      await this.assertStageExists(input.stageId);
    }
    if (input.customerId) {
      await this.assertCustomerExists(input.customerId);
    }
    if (input.accountId) {
      await this.assertAccountExists(input.accountId);
    }
    if (input.unitId) {
      await this.assertUnitExists(input.unitId);
    }

    const data: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) throw new BadRequestException('name cannot be empty');
      data.name = name;
    }
    if (input.value !== undefined)
      data.value = this.normalizeValue(input.value);
    if (input.stageId !== undefined) data.stageId = input.stageId;
    if (input.customerId !== undefined) data.customerId = input.customerId;
    if (input.accountId !== undefined) data.accountId = input.accountId || null;
    if (input.unitId !== undefined) data.unitId = input.unitId || null;

    const deal = await this.prisma.deal.update({
      where: { id },
      data,
      include: dealInclude,
    });

    await this.recordAudit(userId, 'deal.updated', deal.id);

    return deal;
  }

  async moveStage(userId: string, id: string, stageId: string) {
    if (!stageId) throw new BadRequestException('stageId is required');

    const existing = await this.prisma.deal.findFirst({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Deal ${id} was not found`);
    }

    await this.assertStageExists(stageId);

    const deal = await this.prisma.deal.update({
      where: { id },
      data: { stageId },
      include: dealInclude,
    });

    await this.recordAudit(userId, 'deal.stage_changed', deal.id, {
      from: existing.stageId,
      to: stageId,
    });

    return deal;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.deal.findFirst({
      where: { id },
      include: { _count: { select: { contracts: true } } },
    });

    if (!existing) {
      throw new NotFoundException(`Deal ${id} was not found`);
    }

    if (existing._count.contracts > 0) {
      throw new BadRequestException(
        'Cannot delete a deal with linked contracts',
      );
    }

    await this.prisma.deal.delete({ where: { id } });
    await this.recordAudit(userId, 'deal.deleted', id);

    return { id, deleted: true };
  }

  private normalizeValue(value: number | string): string {
    const parsed = typeof value === 'string' ? Number(value) : value;

    if (value === undefined || value === null || Number.isNaN(parsed)) {
      throw new BadRequestException('value must be a valid number');
    }
    if (parsed < 0) {
      throw new BadRequestException('value cannot be negative');
    }

    return parsed.toFixed(2);
  }

  private async assertStageExists(stageId: string) {
    const stage = await this.prisma.dealStage.findFirst({
      where: { id: stageId },
    });
    if (!stage) {
      throw new BadRequestException(`Deal stage ${stageId} was not found`);
    }
  }

  private async assertCustomerExists(customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId },
    });
    if (!customer) {
      throw new BadRequestException(`Customer ${customerId} was not found`);
    }
  }

  private async assertAccountExists(accountId: string) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId },
    });
    if (!account) {
      throw new BadRequestException(`Account ${accountId} was not found`);
    }
  }

  private async assertUnitExists(unitId: string) {
    const unit = await this.prisma.unit.findFirst({
      where: { id: unitId },
    });
    if (!unit) {
      throw new BadRequestException(`Unit ${unitId} was not found`);
    }
  }

  private recordAudit(
    userId: string,
    action: string,
    entityId: string,
    newValues?: Record<string, string>,
  ) {
    return this.prisma.auditLog.create({
      data: { userId, action, entityType: 'Deal', entityId, newValues },
    });
  }
}
