import { BadRequestException, NotFoundException } from '@nestjs/common';
import { NextActionService } from './next-action.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

const NOW = new Date('2026-12-25T10:00:00.000Z');
const DUE = '2026-12-27T09:00:00.000Z';

function user(): AuthenticatedUser {
  return {
    id: 'user-agent',
    email: 'agent@betflow.test',
    roles: ['Agent'],
    permissions: ['leads.manage'],
  };
}

function buildPrisma() {
  const tx = {
    task: {
      create: jest.fn().mockImplementation(({ data }: any) =>
        Promise.resolve({
          id: 'task-1',
          title: data.title,
          dueDate: data.dueDate,
        }),
      ),
    },
    note: { create: jest.fn().mockResolvedValue({ id: 'note-1' }) },
    auditLog: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
  };

  return {
    tx,
    prisma: {
      lead: { findFirst: jest.fn().mockResolvedValue({ id: 'lead-1' }) },
      customer: { findFirst: jest.fn().mockResolvedValue({ id: 'cust-1' }) },
      $transaction: jest.fn((cb: any) => cb(tx)),
    },
  };
}

describe('NextActionService', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('creates a follow-up task assigned to the logging agent', async () => {
    const { prisma, tx } = buildPrisma();
    const service = new NextActionService(prisma as never);

    const result = await service.record(user(), {
      entityType: 'Lead',
      entityId: 'lead-1',
      title: '  Call back about 3-bed unit  ',
      dueDate: DUE,
    });

    expect(tx.task.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: 'Call back about 3-bed unit',
          status: 'TODO',
          category: 'CLIENT_FOLLOWUP',
          assigneeId: 'user-agent',
          entityType: 'Lead',
          entityId: 'lead-1',
        }),
      }),
    );
    expect(result).toEqual({
      taskId: 'task-1',
      title: 'Call back about 3-bed unit',
      dueAt: new Date(DUE).toISOString(),
      overdue: false,
    });
  });

  it('records the outcome as a note when one is given', async () => {
    const { prisma, tx } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await service.record(user(), {
      entityType: 'Customer',
      entityId: 'cust-1',
      title: 'Send proforma',
      dueDate: DUE,
      outcome: 'Interested, wants a corner unit on floor 8.',
    });

    expect(tx.note.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          content: 'Interested, wants a corner unit on floor 8.',
          authorId: 'user-agent',
          entityType: 'Customer',
          entityId: 'cust-1',
        }),
      }),
    );
  });

  it('skips the note when no outcome was dictated', async () => {
    const { prisma, tx } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await service.record(user(), {
      entityType: 'Lead',
      entityId: 'lead-1',
      title: 'Follow up',
      dueDate: DUE,
    });

    expect(tx.note.create).not.toHaveBeenCalled();
  });

  it('writes the task and note in a single transaction', async () => {
    const { prisma, tx } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await service.record(user(), {
      entityType: 'Lead',
      entityId: 'lead-1',
      title: 'Follow up',
      dueDate: DUE,
      outcome: 'Call went well',
    });

    // An agent must never end up with a next step but no record of why.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.task.create).toHaveBeenCalled();
    expect(tx.note.create).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'next_action.recorded' }),
      }),
    );
  });

  it('rejects a missing title', async () => {
    const { prisma } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await expect(
      service.record(user(), {
        entityType: 'Lead',
        entityId: 'lead-1',
        title: '   ',
        dueDate: DUE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an invalid due date', async () => {
    const { prisma } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await expect(
      service.record(user(), {
        entityType: 'Lead',
        entityId: 'lead-1',
        title: 'Follow up',
        dueDate: 'next Tuesday-ish',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an unsupported entity type', async () => {
    const { prisma } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await expect(
      service.record(user(), {
        entityType: 'Deal' as never,
        entityId: 'deal-1',
        title: 'Follow up',
        dueDate: DUE,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('404s when the contact does not exist', async () => {
    const { prisma } = buildPrisma();
    prisma.lead.findFirst.mockResolvedValue(null);
    const service = new NextActionService(prisma as never);

    await expect(
      service.record(user(), {
        entityType: 'Lead',
        entityId: 'ghost',
        title: 'Follow up',
        dueDate: DUE,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an over-long outcome instead of truncating it', async () => {
    const { prisma } = buildPrisma();
    const service = new NextActionService(prisma as never);

    await expect(
      service.record(user(), {
        entityType: 'Lead',
        entityId: 'lead-1',
        title: 'Follow up',
        dueDate: DUE,
        outcome: 'x'.repeat(2001),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
