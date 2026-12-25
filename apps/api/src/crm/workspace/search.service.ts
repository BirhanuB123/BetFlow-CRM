import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  getTransliteratedVariants,
  looksLikePhone,
  phoneSearchDigits,
  type SearchResponse,
  type SearchResult,
  type SearchResultKind,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import { leadOwnerScope } from './workspace.scope';

/** Rows returned per kind, so no single kind can crowd out the others. */
const PER_KIND_LIMIT = 5;
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 120;

/** Permission each result kind is gated behind, mirroring the controllers. */
const KIND_PERMISSION: Record<SearchResultKind, string> = {
  LEAD: 'leads.manage',
  CUSTOMER: 'leads.manage',
  DEAL: 'leads.manage',
  UNIT: 'inventory.manage',
};

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Cross-module lookup for the command palette: leads, customers, deals and
   * units by name, phone or unit number.
   *
   * Every kind is gated on the permission its own controller requires, so the
   * palette can never surface a record the user could not open. Kinds the user
   * cannot read are reported in `deniedKinds` rather than silently dropped.
   */
  async search(
    user: AuthenticatedUser,
    rawQuery: string,
    limit = PER_KIND_LIMIT,
  ): Promise<SearchResponse> {
    const query = (rawQuery ?? '').trim();

    if (query.length < MIN_QUERY_LENGTH) {
      throw new BadRequestException(
        `q must be at least ${MIN_QUERY_LENGTH} characters`,
      );
    }
    if (query.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(
        `q must be ${MAX_QUERY_LENGTH} characters or fewer`,
      );
    }

    const take = Math.min(Math.max(Math.trunc(limit), 1), 25);
    const granted = new Set(user.permissions ?? []);
    const allows = (kind: SearchResultKind) =>
      granted.has(KIND_PERMISSION[kind]);

    const deniedKinds: SearchResultKind[] = (
      ['LEAD', 'CUSTOMER', 'DEAL', 'UNIT'] as SearchResultKind[]
    ).filter((kind) => !allows(kind));

    const isPhone = looksLikePhone(query);
    const digits = isPhone ? phoneSearchDigits(query) : null;

    const contactWhere = this.contactWhere(query, digits);
    const ownerScope = leadOwnerScope(user);

    const [
      leads,
      leadCount,
      customers,
      customerCount,
      deals,
      dealCount,
      units,
      unitCount,
    ] = await Promise.all([
      allows('LEAD')
        ? this.prisma.lead.findMany({
            where: { ...contactWhere, ...ownerScope },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              company: true,
              email: true,
              phone: true,
              status: true,
            },
            orderBy: { createdAt: 'desc' },
            take,
          })
        : [],
      allows('LEAD')
        ? this.prisma.lead.count({ where: { ...contactWhere, ...ownerScope } })
        : 0,

      allows('CUSTOMER')
        ? this.prisma.customer.findMany({
            where: contactWhere,
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              account: { select: { name: true } },
            },
            orderBy: { createdAt: 'desc' },
            take,
          })
        : [],
      allows('CUSTOMER')
        ? this.prisma.customer.count({ where: contactWhere })
        : 0,

      // Deals have no phone of their own; a phone query reaches them through
      // the contact, so only run a name match when the query is not a number.
      allows('DEAL') && !isPhone
        ? this.prisma.deal.findMany({
            where: { name: { contains: query, mode: 'insensitive' } },
            select: {
              id: true,
              name: true,
              stage: { select: { name: true } },
              customer: {
                select: { firstName: true, lastName: true, phone: true },
              },
            },
            orderBy: { createdAt: 'desc' },
            take,
          })
        : [],
      allows('DEAL') && !isPhone
        ? this.prisma.deal.count({
            where: { name: { contains: query, mode: 'insensitive' } },
          })
        : 0,

      allows('UNIT')
        ? this.prisma.unit.findMany({
            where: { unitNumber: { contains: query, mode: 'insensitive' } },
            select: {
              id: true,
              unitNumber: true,
              type: true,
              status: true,
              floor: {
                select: {
                  floorNumber: true,
                  building: {
                    select: {
                      name: true,
                      project: { select: { name: true } },
                    },
                  },
                },
              },
            },
            orderBy: { unitNumber: 'asc' },
            take,
          })
        : [],
      allows('UNIT')
        ? this.prisma.unit.count({
            where: { unitNumber: { contains: query, mode: 'insensitive' } },
          })
        : 0,
    ]);

    const results: SearchResult[] = [
      ...leads.map((lead): SearchResult => ({
        id: `LEAD:${lead.id}`,
        kind: 'LEAD',
        entityId: lead.id,
        title: `${lead.firstName} ${lead.lastName}`.trim(),
        subtitle: lead.company || this.humanize(lead.status),
        matchedOn: isPhone ? 'PHONE' : 'NAME',
        matchedValue: isPhone ? lead.phone : null,
        phone: lead.phone,
        href: '/pipeline?tab=leads',
      })),
      ...customers.map((customer): SearchResult => ({
        id: `CUSTOMER:${customer.id}`,
        kind: 'CUSTOMER',
        entityId: customer.id,
        title: `${customer.firstName} ${customer.lastName}`.trim(),
        subtitle: customer.account?.name ?? null,
        matchedOn: isPhone ? 'PHONE' : 'NAME',
        matchedValue: isPhone ? customer.phone : null,
        phone: customer.phone,
        href: `/customers/${customer.id}`,
      })),
      ...deals.map((deal): SearchResult => ({
        id: `DEAL:${deal.id}`,
        kind: 'DEAL',
        entityId: deal.id,
        title: deal.name,
        subtitle: deal.customer
          ? `${deal.customer.firstName} ${deal.customer.lastName}`.trim()
          : (deal.stage?.name ?? null),
        matchedOn: 'NAME',
        matchedValue: null,
        phone: deal.customer?.phone ?? null,
        href: `/deals/${deal.id}`,
      })),
      ...units.map((unit): SearchResult => {
        const project = unit.floor?.building?.project?.name;
        const building = unit.floor?.building?.name;
        return {
          id: `UNIT:${unit.id}`,
          kind: 'UNIT',
          entityId: unit.id,
          title: `Unit ${unit.unitNumber}`,
          subtitle: [project, building].filter(Boolean).join(' · ') || null,
          matchedOn: 'UNIT_NUMBER',
          matchedValue: unit.unitNumber,
          phone: null,
          href: '/units',
        };
      }),
    ];

    return {
      query,
      phoneQuery: isPhone,
      results,
      counts: {
        LEAD: leadCount,
        CUSTOMER: customerCount,
        DEAL: dealCount,
        UNIT: unitCount,
      },
      deniedKinds,
    };
  }

  /**
   * Shared name/phone/email filter for leads and customers.
   *
   * A phone query matches on the significant subscriber digits so `0911…`,
   * `+251911…` and a bare `911…` all find the same record. Otherwise the query
   * is matched across the name fields, including transliterated Amharic/Latin
   * variants so "Abebe" also finds "አበበ".
   */
  private contactWhere(
    query: string,
    digits: string | null,
  ): Prisma.LeadWhereInput & Prisma.CustomerWhereInput {
    if (digits) {
      return { phone: { contains: digits } };
    }

    const variants = getTransliteratedVariants(query);
    return {
      OR: variants.flatMap((term) => [
        { firstName: { contains: term, mode: 'insensitive' as const } },
        { lastName: { contains: term, mode: 'insensitive' as const } },
        { email: { contains: term, mode: 'insensitive' as const } },
      ]),
    };
  }

  private humanize(value: string | null | undefined): string | null {
    if (!value) return null;
    return value
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
