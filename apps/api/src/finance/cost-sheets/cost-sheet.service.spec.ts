import { NotFoundException } from '@nestjs/common';
import { CostSheetService } from './cost-sheet.service';
import { PaymentPlanService } from '../payments/payment-plan.service';
import type { AuthenticatedUser } from '../../core/auth/auth.types';

const USER: AuthenticatedUser = {
  id: 'user-1',
  email: 'agent@betflow.test',
  roles: ['Agent'],
  permissions: ['inventory.manage'],
};

/** The Ethiopian statutory defaults seeded by the tax_rules migration. */
const SEEDED_RULES = [
  {
    code: 'VAT_RESIDENTIAL',
    label: 'VAT — residential premises (exempt)',
    labelAm: null,
    kind: 'EXEMPT',
    rate: 0,
    scope: 'RESIDENTIAL',
    borneBy: 'BUYER',
    legalBasis: 'VAT Proclamation No. 1341/2024, Art. 10 and Schedule 2',
    isConfirmed: true,
    sortOrder: 10,
  },
  {
    code: 'STAMP_DUTY_TITLE',
    label: 'Stamp duty — registration of title (2%)',
    labelAm: null,
    kind: 'PERCENTAGE',
    rate: 2,
    scope: 'ALL',
    borneBy: 'BUYER',
    legalBasis: 'Stamp Duty Proclamation No. 110/1998',
    isConfirmed: true,
    sortOrder: 30,
  },
  {
    code: 'CITY_TRANSFER_CHARGE',
    label: 'City transfer & registration service charge',
    labelAm: null,
    kind: 'PERCENTAGE',
    rate: 0,
    scope: 'ALL',
    borneBy: 'BUYER',
    legalBasis: 'City administration tariff — rate not yet confirmed',
    isConfirmed: false,
    sortOrder: 40,
  },
  {
    code: 'CAPITAL_GAINS_DISPOSAL',
    label: 'Gain on disposal of immovable property (15%)',
    labelAm: null,
    kind: 'PERCENTAGE',
    rate: 15,
    scope: 'ALL',
    borneBy: 'SELLER',
    legalBasis: 'Income Tax (Amendment) Proclamation No. 1395/2025',
    isConfirmed: true,
    sortOrder: 50,
  },
];

function unitRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'unit-1',
    unitNumber: 'B-402',
    type: 'APARTMENT',
    price: '4500000.00',
    area: 120,
    floor: {
      floorNumber: 4,
      name: null,
      building: { name: 'Tower B', project: { name: 'Bole Heights' } },
    },
    ...overrides,
  };
}

function buildPrisma(
  unit: Record<string, unknown> | null = unitRow(),
  rules = SEEDED_RULES,
) {
  return {
    unit: { findFirst: jest.fn().mockResolvedValue(unit) },
    taxRule: { findMany: jest.fn().mockResolvedValue(rules) },
    tenant: { findFirst: jest.fn().mockResolvedValue({ currency: 'ETB' }) },
    user: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ firstName: 'Birhanu', lastName: 'B' }),
    },
  };
}

function buildService(prisma: unknown) {
  return new CostSheetService(prisma as never, new PaymentPlanService());
}

describe('CostSheetService', () => {
  it('404s on a missing unit', async () => {
    const service = buildService(buildPrisma(null));

    await expect(service.build(USER, 'ghost')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('Ethiopian statutory charges', () => {
    it('applies the residential VAT exemption rather than 15%', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');
      const vat = sheet.buyerLines.find((l) => l.code === 'VAT_RESIDENTIAL');

      // VAT Proclamation 1341/2024 made residential premises an exempt supply.
      // Charging 15% here would overstate every residential sheet by 675,000.
      expect(vat?.kind).toBe('EXEMPT');
      expect(vat?.amount).toBe(0);
      expect(vat?.legalBasis).toContain('1341/2024');
    });

    it('charges 2% stamp duty on registration of title', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');
      const stamp = sheet.buyerLines.find((l) => l.code === 'STAMP_DUTY_TITLE');

      expect(stamp?.ratePercent).toBe(2);
      expect(stamp?.amount).toBe(90_000);
      expect(stamp?.legalBasis).toContain('110/1998');
    });

    it('totals the buyer lines onto the unit price', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');

      // 4,500,000 + 0 (VAT exempt) + 90,000 (stamp) + 0 (unconfirmed city).
      expect(sheet.totalPayableByBuyer).toBe(4_590_000);
    });

    it('keeps seller-borne charges out of the buyer total', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');

      expect(sheet.sellerLines.map((l) => l.code)).toEqual([
        'CAPITAL_GAINS_DISPOSAL',
      ]);
      expect(sheet.buyerLines.map((l) => l.code)).not.toContain(
        'CAPITAL_GAINS_DISPOSAL',
      );
      // 15% of 4.5M would be 675,000 — it must not land in the buyer's figure.
      expect(sheet.totalPayableByBuyer).toBe(4_590_000);
    });

    it('selects commercial rules for a commercial unit type', async () => {
      const prisma = buildPrisma(unitRow({ type: 'SHOP' }));
      const service = buildService(prisma);

      await service.build(USER, 'unit-1');

      expect(prisma.taxRule.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            scope: { in: ['COMMERCIAL', 'ALL'] },
          }),
        }),
      );
    });

    it('selects residential rules for an apartment', async () => {
      const prisma = buildPrisma();
      const service = buildService(prisma);

      await service.build(USER, 'unit-1');

      expect(prisma.taxRule.findMany.mock.calls[0][0].where.scope).toEqual({
        in: ['RESIDENTIAL', 'ALL'],
      });
    });

    it('ignores rules that are not yet in force', async () => {
      const prisma = buildPrisma();
      const service = buildService(prisma);

      await service.build(USER, 'unit-1');

      const where = prisma.taxRule.findMany.mock.calls[0][0].where;
      expect(where.isActive).toBe(true);
      expect(where.effectiveFrom.lte).toBeInstanceOf(Date);
    });
  });

  describe('unconfirmed rates', () => {
    it('contributes zero and is reported, never silently applied', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');
      const city = sheet.buyerLines.find(
        (l) => l.code === 'CITY_TRANSFER_CHARGE',
      );

      expect(city?.unconfirmed).toBe(true);
      expect(city?.amount).toBe(0);
      expect(sheet.unconfirmedCodes).toContain('CITY_TRANSFER_CHARGE');
    });

    it('stays at zero even when a rate was entered without confirming it', async () => {
      // Guards the rule that an unverified figure must not reach a buyer total.
      const rules = SEEDED_RULES.map((r) =>
        r.code === 'CITY_TRANSFER_CHARGE' ? { ...r, rate: 4 } : r,
      );
      const service = buildService(buildPrisma(unitRow(), rules));

      const sheet = await service.build(USER, 'unit-1');
      const city = sheet.buyerLines.find(
        (l) => l.code === 'CITY_TRANSFER_CHARGE',
      );

      expect(city?.ratePercent).toBe(4);
      expect(city?.amount).toBe(0);
      expect(sheet.totalPayableByBuyer).toBe(4_590_000);
    });

    it('applies the rate once it is confirmed', async () => {
      const rules = SEEDED_RULES.map((r) =>
        r.code === 'CITY_TRANSFER_CHARGE'
          ? { ...r, rate: 4, isConfirmed: true }
          : r,
      );
      const service = buildService(buildPrisma(unitRow(), rules));

      const sheet = await service.build(USER, 'unit-1');

      // 4,500,000 + 90,000 stamp + 180,000 city.
      expect(sheet.totalPayableByBuyer).toBe(4_770_000);
      expect(sheet.unconfirmedCodes).toEqual([]);
    });

    it('does not mark an exemption as unconfirmed', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');
      const vat = sheet.buyerLines.find((l) => l.code === 'VAT_RESIDENTIAL');

      expect(vat?.unconfirmed).toBe(false);
    });
  });

  describe('agreed price and schedule', () => {
    it('computes charges off a negotiated price when given', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1', {
        agreedPrice: 4_000_000,
      });

      expect(sheet.unitPrice).toBe(4_000_000);
      expect(
        sheet.buyerLines.find((l) => l.code === 'STAMP_DUTY_TITLE')?.amount,
      ).toBe(80_000);
      expect(sheet.totalPayableByBuyer).toBe(4_080_000);
    });

    it('rejects a non-positive agreed price', async () => {
      const service = buildService(buildPrisma());

      await expect(
        service.build(USER, 'unit-1', { agreedPrice: 0 }),
      ).rejects.toThrow();
    });

    it('omits the schedule unless a plan was requested', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1');

      expect(sheet.paymentSchedule).toEqual([]);
    });

    it('builds a schedule that sums back to the unit price', async () => {
      const service = buildService(buildPrisma());

      const sheet = await service.build(USER, 'unit-1', {
        downPaymentPercent: 30,
        installmentsCount: 6,
        handoverPercent: 10,
      });

      const total = sheet.paymentSchedule.reduce((s, r) => s + r.amount, 0);
      expect(Math.round(total)).toBe(4_500_000);
      expect(sheet.paymentSchedule[0].label).toContain('30%');
    });
  });

  it('records who issued the sheet and in which currency', async () => {
    const service = buildService(buildPrisma());

    const sheet = await service.build(USER, 'unit-1');

    expect(sheet.issuedById).toBe('user-1');
    expect(sheet.issuedByName).toBe('Birhanu B');
    expect(sheet.currency).toBe('ETB');
    expect(new Date(sheet.issuedAt).getTime()).not.toBeNaN();
  });

  it('falls back to ETB when no tenant row exists', async () => {
    const prisma = buildPrisma();
    prisma.tenant.findFirst.mockResolvedValue(null);
    const service = buildService(prisma);

    const sheet = await service.build(USER, 'unit-1');

    expect(sheet.currency).toBe('ETB');
  });
});
