import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  UnitMatch,
  UnitMatchResponse,
  UnitPreferences,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';

/** Budget tolerance: a unit this far over budget is still worth showing. */
const BUDGET_STRETCH = 0.1;
/** Area within this fraction of the requested size counts as a match. */
const AREA_TOLERANCE = 0.15;

const MAX_MATCHES = 12;

/** Floor preference labels mapped to the floor numbers they cover. */
const FLOOR_BANDS: Array<{ test: RegExp; min: number; max: number }> = [
  { test: /ground|commercial floor/i, min: 0, max: 0 },
  { test: /low/i, min: 1, max: 5 },
  { test: /mid/i, min: 6, max: 10 },
  { test: /high|view/i, min: 11, max: 999 },
  { test: /penthouse|top/i, min: 11, max: 999 },
];

@Injectable()
export class UnitMatchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Suggests available units that fit a buyer's stated preferences.
   *
   * Preferences are read from the most recent site visit rather than from a new
   * form: SiteVisit already captures budget, size, bedrooms, floor band, facing
   * direction and purpose during the visit, so matching uses what the agent has
   * already recorded instead of asking for it twice.
   */
  async forContact(
    entityType: string,
    entityId: string,
  ): Promise<UnitMatchResponse> {
    if (entityType !== 'Lead' && entityType !== 'Customer') {
      throw new BadRequestException('entityType must be Lead or Customer');
    }
    if (!entityId?.trim()) {
      throw new BadRequestException('entityId is required');
    }

    const visit = await this.prisma.siteVisit.findFirst({
      where:
        entityType === 'Lead' ? { leadId: entityId } : { customerId: entityId },
      select: {
        budgetETB: true,
        preferredSqm: true,
        bedroomCount: true,
        preferredFloor: true,
        propertyType: true,
        facingDirection: true,
        purpose: true,
      },
      orderBy: { date: 'desc' },
    });

    if (!visit) {
      return { entityType, entityId, preferences: null, matches: [] };
    }

    const preferences: UnitPreferences = {
      budgetETB: visit.budgetETB === null ? null : Number(visit.budgetETB),
      preferredSqm:
        visit.preferredSqm === null ? null : Number(visit.preferredSqm),
      bedroomCount: visit.bedroomCount,
      preferredFloor: visit.preferredFloor,
      propertyType: visit.propertyType,
      facingDirection: visit.facingDirection,
      purpose: visit.purpose,
    };

    const units = await this.prisma.unit.findMany({
      where: {
        status: 'AVAILABLE',
        ...(preferences.budgetETB
          ? {
              price: {
                lte: (preferences.budgetETB * (1 + BUDGET_STRETCH)).toFixed(2),
              },
            }
          : {}),
      },
      select: {
        id: true,
        unitNumber: true,
        type: true,
        status: true,
        price: true,
        area: true,
        floor: {
          select: {
            floorNumber: true,
            building: {
              select: { name: true, project: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { price: 'asc' },
      take: 60,
    });

    const matches = units
      .map((unit) => this.score(unit, preferences))
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, MAX_MATCHES);

    return { entityType, entityId, preferences, matches };
  }

  private score(
    unit: {
      id: string;
      unitNumber: string;
      type: string;
      status: string;
      price: unknown;
      area: number | null;
      floor: {
        floorNumber: number;
        building: { name: string; project: { name: string } | null } | null;
      } | null;
    },
    prefs: UnitPreferences,
  ): UnitMatch {
    const reasons: string[] = [];
    const warnings: string[] = [];
    const price = Number(unit.price);

    // Each satisfied preference contributes; the score is the share met.
    let considered = 0;
    let met = 0;

    if (prefs.budgetETB) {
      considered++;
      if (price <= prefs.budgetETB) {
        met++;
        const headroom = prefs.budgetETB - price;
        reasons.push(
          headroom > 0
            ? `Within budget, ${this.compact(headroom)} to spare`
            : 'Exactly at budget',
        );
      } else {
        const over = ((price - prefs.budgetETB) / prefs.budgetETB) * 100;
        warnings.push(`${over.toFixed(0)}% over stated budget`);
      }
    }

    if (prefs.preferredSqm && unit.area) {
      considered++;
      const delta = Math.abs(unit.area - prefs.preferredSqm);
      if (delta <= prefs.preferredSqm * AREA_TOLERANCE) {
        met++;
        reasons.push(`Size matches (${unit.area} m²)`);
      } else if (unit.area > prefs.preferredSqm) {
        warnings.push(`Larger than requested (${unit.area} m²)`);
      } else {
        warnings.push(`Smaller than requested (${unit.area} m²)`);
      }
    }

    if (prefs.propertyType) {
      considered++;
      if (this.typeMatches(unit.type, prefs.propertyType)) {
        met++;
        reasons.push(`Property type matches (${unit.type})`);
      } else {
        warnings.push(`Different type (${unit.type})`);
      }
    }

    if (prefs.preferredFloor && unit.floor) {
      considered++;
      const band = FLOOR_BANDS.find((b) => b.test.test(prefs.preferredFloor!));
      if (
        band &&
        unit.floor.floorNumber >= band.min &&
        unit.floor.floorNumber <= band.max
      ) {
        met++;
        reasons.push(
          `Floor ${unit.floor.floorNumber} is in the band requested`,
        );
      } else if (band) {
        warnings.push(`Floor ${unit.floor.floorNumber} outside preferred band`);
      }
    }

    // Facing direction is not modelled on Unit; see the note on the response.
    const matchScore =
      considered === 0 ? 50 : Math.round((met / considered) * 100);

    return {
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      type: unit.type,
      status: unit.status,
      price: String(unit.price),
      areaSqm: unit.area,
      floorNumber: unit.floor?.floorNumber ?? 0,
      buildingName: unit.floor?.building?.name ?? '—',
      projectName: unit.floor?.building?.project?.name ?? '—',
      matchScore,
      matchReasons: reasons,
      matchWarnings: warnings,
    };
  }

  /**
   * Site visit property types are free text with Amharic in parentheses, e.g.
   * "Apartment (አፓርታማ)", while Unit.type is a bare enum like APARTMENT.
   */
  private typeMatches(unitType: string, preferred: string): boolean {
    const normalizedUnit = unitType.trim().toUpperCase();
    const head = preferred.split('(')[0].trim().toUpperCase();
    if (!head) return false;
    return (
      normalizedUnit === head ||
      head.includes(normalizedUnit) ||
      normalizedUnit.includes(head.split('/')[0].trim())
    );
  }

  private compact(value: number): string {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
    return String(Math.round(value));
  }
}
