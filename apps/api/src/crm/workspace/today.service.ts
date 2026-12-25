import { Injectable } from '@nestjs/common';
import type {
  TodayAction,
  TodayItem,
  TodayItemKind,
  TodayQueue,
  TodayUrgency,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import {
  endOfDay,
  leadOwnerScope,
  minutesBetween,
  seesWholeTeam,
  startOfDay,
} from './workspace.scope';

/** Holds inside this window are close enough to expiry to need attention. */
const HOLD_WARNING_HOURS = 48;

/** Rows returned in one queue. Counts still reflect the full totals. */
const DEFAULT_LIMIT = 50;

/** Urgency rank drives the queue order; lower sorts first. */
const URGENCY_RANK: Record<TodayUrgency, number> = {
  OVERDUE: 0,
  DUE_SOON: 1,
  TODAY: 2,
  WAITING: 3,
};

type ContactLike = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
} | null;

@Injectable()
export class TodayService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One ordered queue of everything an agent should act on now: overdue
   * follow-ups, today's tasks, meetings and site visits, new leads nobody has
   * contacted, and holds expiring within 48 hours.
   */
  async queue(
    user: AuthenticatedUser,
    limit = DEFAULT_LIMIT,
  ): Promise<TodayQueue> {
    const now = new Date();
    const dayStart = startOfDay(now);
    const dayEnd = endOfDay(now);
    const holdCutoff = new Date(now.getTime() + HOLD_WARNING_HOURS * 3_600_000);
    const teamWide = seesWholeTeam(user);
    const ownerScope = leadOwnerScope(user);

    // A manager sees every agent's tasks; an agent sees only their own.
    const assigneeScope = teamWide ? {} : { assigneeId: user.id };

    // Interactions belong to a lead or a customer. Scoping by owner only works
    // through the lead side, so for customers we fall back to team-wide reads —
    // Customer carries no owner column (see Phase 0 findings on tenancy).
    const contactScope = teamWide
      ? {}
      : { OR: [{ lead: ownerScope }, { customerId: { not: null } }] };

    const [
      overdueCalls,
      todaysTasks,
      todaysMeetings,
      todaysVisits,
      newLeads,
      expiringHolds,
    ] = await Promise.all([
      this.prisma.callLog.findMany({
        where: {
          status: { in: ['PENDING', 'OVERDUE'] },
          dueDate: { lt: now },
          ...contactScope,
        },
        select: {
          id: true,
          subject: true,
          callPurpose: true,
          dueDate: true,
          lead: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
        },
        orderBy: { dueDate: 'asc' },
      }),

      this.prisma.task.findMany({
        where: {
          status: { not: 'DONE' },
          dueDate: { lt: dayEnd },
          ...assigneeScope,
        },
        select: {
          id: true,
          title: true,
          category: true,
          dueDate: true,
          status: true,
          entityType: true,
          entityId: true,
        },
        orderBy: { dueDate: 'asc' },
      }),

      this.prisma.meeting.findMany({
        where: {
          status: 'SCHEDULED',
          date: { gte: dayStart, lt: dayEnd },
          ...contactScope,
        },
        select: {
          id: true,
          title: true,
          meetingType: true,
          location: true,
          date: true,
          lead: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
        },
        orderBy: { date: 'asc' },
      }),

      this.prisma.siteVisit.findMany({
        where: {
          status: 'SCHEDULED',
          date: { gte: dayStart, lt: dayEnd },
          ...contactScope,
        },
        select: {
          id: true,
          date: true,
          propertyType: true,
          notes: true,
          lead: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
        },
        orderBy: { date: 'asc' },
      }),

      // "Uncontacted" means no call, meeting, or visit has ever been logged.
      this.prisma.lead.findMany({
        where: {
          status: 'NEW',
          convertedAt: null,
          callLogs: { none: {} },
          meetings: { none: {} },
          siteVisits: { none: {} },
          ...ownerScope,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          company: true,
          createdAt: true,
          source: { select: { name: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),

      this.prisma.reservation.findMany({
        where: {
          status: { in: ['PENDING', 'APPROVED'] },
          expiryDate: { not: null, lte: holdCutoff },
        },
        select: {
          id: true,
          reservationNumber: true,
          expiryDate: true,
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          unit: { select: { unitNumber: true } },
        },
        orderBy: { expiryDate: 'asc' },
      }),
    ]);

    const items: TodayItem[] = [
      ...overdueCalls.map((call) =>
        this.row({
          kind: 'OVERDUE_FOLLOW_UP',
          entityType: 'Lead',
          entityId: call.id,
          title: call.subject,
          subtitle: this.humanize(call.callPurpose),
          dueAt: call.dueDate,
          now,
          contact: call.customer ?? call.lead,
          contactEntity: call.customer ? 'Customer' : 'Lead',
          primaryAction: 'LOG_OUTCOME',
        }),
      ),

      ...todaysTasks.map((task) =>
        this.row({
          kind: 'TASK',
          entityType: 'Task',
          entityId: task.id,
          title: task.title,
          subtitle: this.humanize(task.category),
          dueAt: task.dueDate,
          now,
          contact: null,
          contactEntity: 'Lead',
          primaryAction: 'COMPLETE_TASK',
        }),
      ),

      ...todaysMeetings.map((meeting) =>
        this.row({
          kind: 'MEETING',
          entityType: 'Meeting',
          entityId: meeting.id,
          title: meeting.title,
          subtitle: meeting.location || this.humanize(meeting.meetingType),
          dueAt: meeting.date,
          now,
          contact: meeting.customer ?? meeting.lead,
          contactEntity: meeting.customer ? 'Customer' : 'Lead',
          primaryAction: 'LOG_OUTCOME',
        }),
      ),

      ...todaysVisits.map((visit) => {
        const person = visit.customer ?? visit.lead;
        const name = person
          ? `${person.firstName} ${person.lastName}`.trim()
          : 'Site visit';
        return this.row({
          kind: 'SITE_VISIT',
          entityType: 'SiteVisit',
          entityId: visit.id,
          title: name,
          subtitle: visit.propertyType
            ? this.humanize(visit.propertyType)
            : null,
          dueAt: visit.date,
          now,
          contact: person,
          contactEntity: visit.customer ? 'Customer' : 'Lead',
          primaryAction: 'CONFIRM_VISIT',
        });
      }),

      ...newLeads.map((lead): TodayItem => {
        const name = `${lead.firstName} ${lead.lastName}`.trim();
        return {
          id: `NEW_LEAD:${lead.id}`,
          kind: 'NEW_LEAD',
          urgency: 'WAITING',
          title: name,
          subtitle: lead.company || lead.source?.name || null,
          dueAt: null,
          overdueByMinutes: null,
          waitingMinutes: minutesBetween(lead.createdAt, now),
          entityType: 'Lead',
          entityId: lead.id,
          contact: {
            id: lead.id,
            entityType: 'Lead',
            name,
            phone: lead.phone,
          },
          primaryAction: 'CALL_LEAD',
        };
      }),

      ...expiringHolds.map((hold) =>
        this.row({
          kind: 'EXPIRING_HOLD',
          entityType: 'Reservation',
          entityId: hold.id,
          title: hold.unit?.unitNumber
            ? `Unit ${hold.unit.unitNumber}`
            : (hold.reservationNumber ?? 'Reservation'),
          subtitle: hold.customer
            ? `${hold.customer.firstName} ${hold.customer.lastName}`.trim()
            : null,
          dueAt: hold.expiryDate,
          now,
          contact: hold.customer,
          contactEntity: 'Customer',
          primaryAction: 'REVIEW_HOLD',
        }),
      ),
    ];

    const counts: Record<TodayItemKind, number> = {
      OVERDUE_FOLLOW_UP: overdueCalls.length,
      TASK: todaysTasks.length,
      MEETING: todaysMeetings.length,
      SITE_VISIT: todaysVisits.length,
      NEW_LEAD: newLeads.length,
      EXPIRING_HOLD: expiringHolds.length,
    };

    items.sort(this.compareRows);

    return {
      generatedAt: now.toISOString(),
      items: items.slice(0, limit),
      counts,
      scopedToTeam: teamWide,
    };
  }

  /**
   * Most urgent first; within the same urgency the earliest due time wins, and
   * rows with no due time (new leads) fall back to the longest wait.
   */
  private compareRows = (a: TodayItem, b: TodayItem): number => {
    const byUrgency = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    if (byUrgency !== 0) return byUrgency;

    if (a.dueAt && b.dueAt) {
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    }
    if (a.dueAt) return -1;
    if (b.dueAt) return 1;

    return (b.waitingMinutes ?? 0) - (a.waitingMinutes ?? 0);
  };

  private row(input: {
    kind: TodayItemKind;
    entityType: TodayItem['entityType'];
    entityId: string;
    title: string;
    subtitle: string | null;
    dueAt: Date | null;
    now: Date;
    contact: ContactLike;
    contactEntity: 'Lead' | 'Customer';
    primaryAction: TodayAction;
  }): TodayItem {
    const { dueAt, now } = input;
    const overdue = dueAt ? dueAt.getTime() < now.getTime() : false;
    const dueWithinHour =
      dueAt && !overdue && dueAt.getTime() - now.getTime() <= 3_600_000;

    const urgency: TodayUrgency = overdue
      ? 'OVERDUE'
      : dueWithinHour
        ? 'DUE_SOON'
        : 'TODAY';

    return {
      id: `${input.kind}:${input.entityId}`,
      kind: input.kind,
      urgency,
      title: input.title,
      subtitle: input.subtitle,
      dueAt: dueAt ? dueAt.toISOString() : null,
      overdueByMinutes: overdue && dueAt ? minutesBetween(dueAt, now) : null,
      waitingMinutes: null,
      entityType: input.entityType,
      entityId: input.entityId,
      contact: input.contact
        ? {
            id: input.contact.id,
            entityType: input.contactEntity,
            name: `${input.contact.firstName} ${input.contact.lastName}`.trim(),
            phone: input.contact.phone,
          }
        : null,
      primaryAction: input.primaryAction,
    };
  }

  /** CONSTANT_CASE enum values are stored, not display text; soften for the UI. */
  private humanize(value: string | null | undefined): string | null {
    if (!value) return null;
    return value
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
