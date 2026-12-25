import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  phoneSearchDigits,
  type ContactTimeline,
  type TimelineDirection,
  type TimelineEvent,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

/** Audit actions that represent a stage or status move worth showing. */
const STAGE_CHANGE_ACTIONS = [
  'lead.status_changed',
  'lead.converted',
  'deal.stage_changed',
  'reservation.status_changed',
  'contract.signed',
];

const STAGE_CHANGE_LABELS: Record<string, string> = {
  'lead.status_changed': 'Lead status changed',
  'lead.converted': 'Converted to contact',
  'deal.stage_changed': 'Deal moved stage',
  'reservation.status_changed': 'Reservation status changed',
  'contract.signed': 'Contract signed',
};

/** Call channels that are really messaging apps, not voice calls. */
const MESSAGING_CHANNELS = new Set(['TELEGRAM', 'WHATSAPP']);

type ContactRef = {
  id: string;
  entityType: 'Lead' | 'Customer';
  phone: string | null;
  /** For a converted contact, the lead it came from. */
  originLeadId: string | null;
};

@Injectable()
export class ContactTimelineService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One merged, newest-first timeline for a contact: calls, SMS, meetings,
   * site visits, notes, documents and stage changes.
   *
   * History carries across a lead-to-customer conversion. Conversion already
   * reassigns interactions, notes and documents to the new contact, but audit
   * entries stay attached to the originating lead id, so those are pulled in
   * too and flagged `fromLeadHistory`.
   *
   * Paginated by keyset on `occurredAt`: each source is queried for rows older
   * than the cursor, then the streams are merged and trimmed. Two events at the
   * exact same millisecond in different sources can straddle a page boundary —
   * acceptable for a human-readable feed, and avoided in practice because the
   * sources write distinct timestamps.
   */
  async timeline(
    entityType: string,
    entityId: string,
    options: { limit?: number; before?: string } = {},
  ): Promise<ContactTimeline> {
    const contact = await this.resolveContact(entityType, entityId);
    const limit = Math.min(
      MAX_LIMIT,
      Math.max(1, Math.trunc(options.limit ?? DEFAULT_LIMIT)),
    );

    let before: Date | undefined;
    if (options.before) {
      const parsed = new Date(options.before);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('before must be a valid ISO timestamp');
      }
      before = parsed;
    }

    const lt = before ? { lt: before } : undefined;

    // Interactions hang off whichever side the contact is; after conversion the
    // records have already been moved onto the customer.
    const side =
      contact.entityType === 'Lead'
        ? { leadId: contact.id }
        : { customerId: contact.id };

    // Audit entries are keyed by entity id and are not migrated on conversion,
    // so a converted contact reads both its own and its originating lead's.
    const auditEntityIds = [contact.id];
    if (contact.originLeadId) auditEntityIds.push(contact.originLeadId);

    const smsDigits = phoneSearchDigits(contact.phone);

    const [calls, meetings, visits, notes, documents, stageChanges, messages] =
      await Promise.all([
        this.prisma.callLog.findMany({
          where: { ...side, ...(lt ? { createdAt: lt } : {}) },
          select: {
            id: true,
            subject: true,
            callType: true,
            callPurpose: true,
            callResult: true,
            status: true,
            notes: true,
            dueDate: true,
            completedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),

        this.prisma.meeting.findMany({
          where: { ...side, ...(lt ? { date: lt } : {}) },
          select: {
            id: true,
            title: true,
            meetingType: true,
            status: true,
            notes: true,
            agenda: true,
            location: true,
            date: true,
          },
          orderBy: { date: 'desc' },
          take: limit,
        }),

        this.prisma.siteVisit.findMany({
          where: { ...side, ...(lt ? { date: lt } : {}) },
          select: {
            id: true,
            status: true,
            notes: true,
            propertyType: true,
            demands: true,
            date: true,
          },
          orderBy: { date: 'desc' },
          take: limit,
        }),

        this.prisma.note.findMany({
          where: {
            entityType: contact.entityType,
            entityId: contact.id,
            ...(lt ? { createdAt: lt } : {}),
          },
          select: {
            id: true,
            content: true,
            createdAt: true,
            author: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),

        this.prisma.document.findMany({
          where: {
            entityType: contact.entityType,
            entityId: contact.id,
            ...(lt ? { uploadedAt: lt } : {}),
          },
          select: {
            id: true,
            name: true,
            category: true,
            status: true,
            uploadedAt: true,
            uploadedBy: { select: { firstName: true, lastName: true } },
          },
          orderBy: { uploadedAt: 'desc' },
          take: limit,
        }),

        this.prisma.auditLog.findMany({
          where: {
            entityId: { in: auditEntityIds },
            action: { in: STAGE_CHANGE_ACTIONS },
            ...(lt ? { createdAt: lt } : {}),
          },
          select: {
            id: true,
            action: true,
            entityId: true,
            newValues: true,
            createdAt: true,
            user: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),

        // SmsOutbox has no relation to a contact, so messages are matched by
        // the significant phone digits — which survives conversion unchanged.
        smsDigits
          ? this.prisma.smsOutbox.findMany({
              where: {
                phone: { contains: smsDigits },
                ...(lt ? { sentAt: lt } : {}),
              },
              select: {
                id: true,
                body: true,
                channel: true,
                status: true,
                triggerType: true,
                sentAt: true,
                deliveredAt: true,
              },
              orderBy: { sentAt: 'desc' },
              take: limit,
            })
          : [],
      ]);

    const events: TimelineEvent[] = [
      ...calls.map((call): TimelineEvent => {
        const channel = MESSAGING_CHANNELS.has(call.callType)
          ? call.callType
          : 'CALL';
        const direction: TimelineDirection =
          call.callType === 'INBOUND'
            ? 'INBOUND'
            : call.callType === 'OUTBOUND'
              ? 'OUTBOUND'
              : null;
        return {
          id: `CALL:${call.id}`,
          kind: 'CALL',
          occurredAt: (call.completedAt ?? call.createdAt).toISOString(),
          title: call.subject,
          body: call.notes,
          status: call.callResult ?? call.status,
          direction,
          channel,
          actor: null,
          fromLeadHistory: false,
        };
      }),

      ...messages.map((sms): TimelineEvent => ({
        id: `SMS:${sms.id}`,
        kind: 'SMS',
        occurredAt: sms.sentAt.toISOString(),
        title: this.humanize(sms.triggerType) ?? 'Message sent',
        body: sms.body,
        status: sms.status,
        direction: 'OUTBOUND',
        channel: sms.channel,
        actor: null,
        fromLeadHistory: false,
      })),

      ...meetings.map((meeting): TimelineEvent => ({
        id: `MEETING:${meeting.id}`,
        kind: 'MEETING',
        occurredAt: meeting.date.toISOString(),
        title: meeting.title,
        body: meeting.notes ?? meeting.agenda,
        status: meeting.status,
        direction: null,
        channel: this.humanize(meeting.meetingType),
        actor: null,
        fromLeadHistory: false,
      })),

      ...visits.map((visit): TimelineEvent => ({
        id: `SITE_VISIT:${visit.id}`,
        kind: 'SITE_VISIT',
        occurredAt: visit.date.toISOString(),
        title: visit.propertyType
          ? `Site visit — ${this.humanize(visit.propertyType)}`
          : 'Site visit',
        body: visit.notes ?? visit.demands,
        status: visit.status,
        direction: null,
        channel: null,
        actor: null,
        fromLeadHistory: false,
      })),

      ...notes.map((note): TimelineEvent => ({
        id: `NOTE:${note.id}`,
        kind: 'NOTE',
        occurredAt: note.createdAt.toISOString(),
        title: 'Note',
        body: note.content,
        status: null,
        direction: null,
        channel: null,
        actor: note.author
          ? `${note.author.firstName} ${note.author.lastName}`.trim()
          : null,
        fromLeadHistory: false,
      })),

      ...documents.map((doc): TimelineEvent => ({
        id: `DOCUMENT:${doc.id}`,
        kind: 'DOCUMENT',
        occurredAt: doc.uploadedAt.toISOString(),
        title: doc.name,
        body: this.humanize(doc.category),
        status: doc.status,
        direction: null,
        channel: null,
        actor: doc.uploadedBy
          ? `${doc.uploadedBy.firstName} ${doc.uploadedBy.lastName}`.trim()
          : null,
        fromLeadHistory: false,
      })),

      ...stageChanges.map((log): TimelineEvent => ({
        id: `STAGE_CHANGE:${log.id}`,
        kind: 'STAGE_CHANGE',
        occurredAt: log.createdAt.toISOString(),
        title: STAGE_CHANGE_LABELS[log.action] ?? this.humanize(log.action)!,
        body: this.stageDetail(log.newValues),
        status: null,
        direction: null,
        channel: null,
        actor: log.user
          ? `${log.user.firstName} ${log.user.lastName}`.trim()
          : 'System',
        fromLeadHistory: log.entityId === contact.originLeadId,
      })),
    ];

    events.sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );

    const page = events.slice(0, limit);
    // More to come only if a source could still be holding older rows.
    const exhausted = events.length <= limit;
    const nextCursor =
      exhausted || page.length === 0 ? null : page[page.length - 1].occurredAt;

    return {
      entityType: contact.entityType,
      entityId: contact.id,
      events: page,
      nextCursor,
      convertedFromLeadId: contact.originLeadId,
    };
  }

  private async resolveContact(
    entityType: string,
    entityId: string,
  ): Promise<ContactRef> {
    if (entityType !== 'Lead' && entityType !== 'Customer') {
      throw new BadRequestException('entityType must be Lead or Customer');
    }
    if (!entityId?.trim()) {
      throw new BadRequestException('entityId is required');
    }

    if (entityType === 'Lead') {
      const lead = await this.prisma.lead.findFirst({
        where: { id: entityId },
        select: { id: true, phone: true },
      });
      if (!lead) throw new NotFoundException(`Lead ${entityId} was not found`);
      return {
        id: lead.id,
        entityType: 'Lead',
        phone: lead.phone,
        originLeadId: null,
      };
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: entityId },
      select: { id: true, phone: true },
    });
    if (!customer) {
      throw new NotFoundException(`Customer ${entityId} was not found`);
    }

    // A contact created by conversion keeps its lead's audit history.
    const originLead = await this.prisma.lead.findFirst({
      where: { convertedCustomerId: customer.id },
      select: { id: true },
    });

    return {
      id: customer.id,
      entityType: 'Customer',
      phone: customer.phone,
      originLeadId: originLead?.id ?? null,
    };
  }

  private stageDetail(newValues: unknown): string | null {
    if (!newValues || typeof newValues !== 'object') return null;
    const values = newValues as Record<string, unknown>;
    if (typeof values.from === 'string' && typeof values.to === 'string') {
      return `${this.humanize(values.from)} → ${this.humanize(values.to)}`;
    }
    return null;
  }

  private humanize(value: string | null | undefined): string | null {
    if (!value) return null;
    return value
      .toLowerCase()
      .replace(/[._]/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
