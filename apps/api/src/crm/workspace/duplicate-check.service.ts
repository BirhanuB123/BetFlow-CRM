import { Injectable } from '@nestjs/common';
import {
  normalizePhone,
  phoneSearchDigits,
  type DuplicateCheckResponse,
  type DuplicateMatch,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';

const MAX_MATCHES = 5;

@Injectable()
export class DuplicateCheckService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Looks for existing leads or contacts on the same phone number, so the lead
   * form can warn before the agent fills in the rest.
   *
   * Advisory only: creating a lead still hard-blocks on a duplicate in
   * LeadsService.create. This runs on the way in so the agent finds out at the
   * phone field rather than at submit, and matches on the significant
   * subscriber digits so `0911…`, `+251911…` and `911…` all resolve alike.
   */
  async byPhone(rawPhone: string | undefined): Promise<DuplicateCheckResponse> {
    const digits = phoneSearchDigits(rawPhone);
    const normalizedPhone = normalizePhone(rawPhone);

    if (!digits) {
      return { normalizedPhone, matches: [] };
    }

    const [leads, customers] = await Promise.all([
      this.prisma.lead.findMany({
        where: { phone: { contains: digits }, convertedAt: null },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          status: true,
          owner: { select: { firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: MAX_MATCHES,
      }),
      this.prisma.customer.findMany({
        where: { phone: { contains: digits } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
        orderBy: { createdAt: 'desc' },
        take: MAX_MATCHES,
      }),
    ]);

    const matches: DuplicateMatch[] = [
      ...leads.map((lead): DuplicateMatch => ({
        kind: 'LEAD',
        entityId: lead.id,
        name: `${lead.firstName} ${lead.lastName}`.trim(),
        phone: lead.phone,
        status: lead.status,
        ownerName: lead.owner
          ? `${lead.owner.firstName} ${lead.owner.lastName}`.trim()
          : null,
        href: '/pipeline?tab=leads',
      })),
      ...customers.map((customer): DuplicateMatch => ({
        kind: 'CUSTOMER',
        entityId: customer.id,
        name: `${customer.firstName} ${customer.lastName}`.trim(),
        phone: customer.phone,
        status: null,
        ownerName: null,
        href: `/customers/${customer.id}`,
      })),
    ];

    return { normalizedPhone, matches: matches.slice(0, MAX_MATCHES) };
  }
}
