import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { LogNextActionInput, NextAction } from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

const MAX_TITLE_LENGTH = 160;
const MAX_OUTCOME_LENGTH = 2000;

@Injectable()
export class NextActionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Record the agreed next step after a call, meeting, or visit was logged.
   *
   * Creates a follow-up task against the contact and, when an outcome was
   * dictated, a note capturing what happened. Both land in one transaction so an
   * agent never ends up with a next step but no record of why, or vice versa.
   */
  async record(
    user: AuthenticatedUser,
    input: LogNextActionInput,
  ): Promise<NextAction> {
    const entityType = this.normalizeEntityType(input.entityType);
    const entityId = input.entityId?.trim();
    if (!entityId) throw new BadRequestException('entityId is required');

    const title = input.title?.trim();
    if (!title) throw new BadRequestException('title is required');
    if (title.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(
        `title must be ${MAX_TITLE_LENGTH} characters or fewer`,
      );
    }

    const dueDate = this.normalizeDueDate(input.dueDate);

    const outcome = input.outcome?.trim();
    if (outcome && outcome.length > MAX_OUTCOME_LENGTH) {
      throw new BadRequestException(
        `outcome must be ${MAX_OUTCOME_LENGTH} characters or fewer`,
      );
    }

    await this.assertContactExists(entityType, entityId);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const task = await tx.task.create({
        data: {
          title,
          description: outcome || null,
          dueDate,
          status: 'TODO',
          priority: 'MEDIUM',
          category: 'CLIENT_FOLLOWUP',
          assigneeId: user.id,
          entityType,
          entityId,
        },
        select: { id: true, title: true, dueDate: true },
      });

      if (outcome) {
        await tx.note.create({
          data: {
            content: outcome,
            authorId: user.id,
            entityType,
            entityId,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'next_action.recorded',
          entityType,
          entityId,
          newValues: {
            taskId: task.id,
            title: task.title,
            dueDate: dueDate.toISOString(),
          },
        },
      });

      return {
        taskId: task.id,
        title: task.title,
        dueAt: task.dueDate ? task.dueDate.toISOString() : null,
        overdue: false,
      };
    });
  }

  private normalizeEntityType(value: string | undefined): 'Lead' | 'Customer' {
    if (value !== 'Lead' && value !== 'Customer') {
      throw new BadRequestException('entityType must be Lead or Customer');
    }
    return value;
  }

  private normalizeDueDate(value: string | undefined): Date {
    if (!value) throw new BadRequestException('dueDate is required');
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('dueDate must be a valid date');
    }
    return date;
  }

  private async assertContactExists(
    entityType: 'Lead' | 'Customer',
    entityId: string,
  ) {
    const found =
      entityType === 'Lead'
        ? await this.prisma.lead.findFirst({
            where: { id: entityId },
            select: { id: true },
          })
        : await this.prisma.customer.findFirst({
            where: { id: entityId },
            select: { id: true },
          });

    if (!found) {
      throw new NotFoundException(`${entityType} ${entityId} was not found`);
    }
  }
}
