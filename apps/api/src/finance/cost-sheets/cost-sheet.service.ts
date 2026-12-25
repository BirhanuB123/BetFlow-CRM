import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CostSheet,
  CostSheetLine,
  CostSheetPaymentRow,
  GenerateCostSheetInput,
  TaxRuleBearer,
  TaxRuleKind,
  TaxRuleScope,
} from '@betflow/shared';
import { PrismaService } from '../../database/prisma.service';
import { PaymentPlanService } from '../payments/payment-plan.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

/** Unit types treated as commercial for tax scoping; everything else is residential. */
const COMMERCIAL_UNIT_TYPES = new Set([
  'SHOP',
  'OFFICE',
  'COMMERCIAL',
  'RETAIL',
  'WAREHOUSE',
]);

type TaxRuleRow = {
  code: string;
  label: string;
  labelAm: string | null;
  kind: string;
  rate: unknown;
  scope: string;
  borneBy: string;
  legalBasis: string;
  isConfirmed: boolean;
  sortOrder: number;
};

@Injectable()
export class CostSheetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentPlans: PaymentPlanService,
  ) {}

  /**
   * Builds the buyer-facing cost breakdown for a unit.
   *
   * Charges come from the TaxRule table rather than constants, so a rate change
   * is a settings edit. Seller-borne charges are listed for transparency but
   * never added to the buyer's total, and rules whose rate is still unconfirmed
   * contribute zero while staying visible on the sheet.
   */
  async build(
    user: AuthenticatedUser,
    unitId: string,
    input: GenerateCostSheetInput = {},
  ): Promise<CostSheet> {
    const unit = await this.prisma.unit.findFirst({
      where: { id: unitId },
      select: {
        id: true,
        unitNumber: true,
        type: true,
        price: true,
        area: true,
        floor: {
          select: {
            floorNumber: true,
            name: true,
            building: {
              select: { name: true, project: { select: { name: true } } },
            },
          },
        },
      },
    });

    if (!unit) {
      throw new NotFoundException(`Unit ${unitId} was not found`);
    }

    const listPrice = Number(unit.price);
    const unitPrice =
      input.agreedPrice !== undefined
        ? this.normalizePrice(input.agreedPrice)
        : listPrice;

    const scope: TaxRuleScope = COMMERCIAL_UNIT_TYPES.has(
      unit.type.trim().toUpperCase(),
    )
      ? 'COMMERCIAL'
      : 'RESIDENTIAL';

    const rules = await this.prisma.taxRule.findMany({
      where: {
        isActive: true,
        scope: { in: [scope, 'ALL'] },
        effectiveFrom: { lte: new Date() },
      },
      select: {
        code: true,
        label: true,
        labelAm: true,
        kind: true,
        rate: true,
        scope: true,
        borneBy: true,
        legalBasis: true,
        isConfirmed: true,
        sortOrder: true,
      },
      orderBy: { sortOrder: 'asc' },
    });

    const lines = rules.map((rule) => this.toLine(rule, unitPrice));
    const buyerLines = lines.filter((line) => line.borneBy === 'BUYER');
    const sellerLines = lines.filter((line) => line.borneBy === 'SELLER');

    const totalPayableByBuyer = this.round2(
      buyerLines.reduce((sum, line) => sum + line.amount, unitPrice),
    );

    const currency = await this.tenantCurrency();
    const tenantUser = await this.prisma.user.findFirst({
      where: { id: user.id },
      select: { firstName: true, lastName: true },
    });

    return {
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      unitType: unit.type,
      projectName: unit.floor?.building?.project?.name ?? '—',
      buildingName: unit.floor?.building?.name ?? '—',
      floorName: unit.floor?.name ?? `Floor ${unit.floor?.floorNumber ?? '—'}`,
      areaSqm: unit.area,
      currency,
      unitPrice: this.round2(unitPrice),
      buyerLines,
      sellerLines,
      totalPayableByBuyer,
      paymentSchedule: this.buildSchedule(unitPrice, input),
      unconfirmedCodes: lines
        .filter((line) => line.unconfirmed)
        .map((line) => line.code),
      issuedAt: new Date().toISOString(),
      issuedByName: tenantUser
        ? `${tenantUser.firstName} ${tenantUser.lastName}`.trim()
        : user.email,
      issuedById: user.id,
    };
  }

  private toLine(rule: TaxRuleRow, base: number): CostSheetLine {
    const kind = rule.kind as TaxRuleKind;
    const rate = Number(rule.rate);

    let amount = 0;
    let ratePercent: number | null = null;

    if (kind === 'PERCENTAGE') {
      ratePercent = rate;
      // An unconfirmed rate must not quietly inflate a buyer's total.
      amount = rule.isConfirmed ? this.round2((base * rate) / 100) : 0;
    } else if (kind === 'FIXED') {
      amount = rule.isConfirmed ? this.round2(rate) : 0;
    }
    // EXEMPT contributes nothing by definition, but still prints as a line so
    // the buyer can see the exemption was applied rather than overlooked.

    return {
      code: rule.code,
      label: rule.label,
      labelAm: rule.labelAm,
      kind,
      ratePercent,
      amount,
      borneBy: rule.borneBy as TaxRuleBearer,
      legalBasis: rule.legalBasis,
      unconfirmed: !rule.isConfirmed && kind !== 'EXEMPT',
    };
  }

  /** Optional instalment plan, delegated to the existing payment planner. */
  private buildSchedule(
    unitPrice: number,
    input: GenerateCostSheetInput,
  ): CostSheetPaymentRow[] {
    if (
      input.downPaymentPercent === undefined &&
      input.installmentsCount === undefined
    ) {
      return [];
    }

    const plan = this.paymentPlans.calculatePaymentPlan({
      unitPrice,
      downPaymentPercent: input.downPaymentPercent ?? 30,
      installmentsCount: input.installmentsCount ?? 8,
      handoverPercent: input.handoverPercent ?? 10,
    });

    return plan.schedule.map((item) => ({
      installmentNumber: item.installmentNumber,
      label: item.label,
      dueDate: item.dueDate,
      amount: item.amount,
      percentage: item.percentage,
    }));
  }

  private async tenantCurrency(): Promise<string> {
    try {
      const tenant = await this.prisma.tenant.findFirst({
        select: { currency: true },
        orderBy: { createdAt: 'asc' },
      });
      return tenant?.currency?.toUpperCase() || 'ETB';
    } catch {
      return 'ETB';
    }
  }

  private normalizePrice(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException('agreedPrice must be greater than 0');
    }
    return value;
  }

  private round2(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
