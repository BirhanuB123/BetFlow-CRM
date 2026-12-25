import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { GenerateCostSheetInput } from '@betflow/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import { PrismaService } from '../../database/prisma.service';
import { CostSheetPdfService } from './cost-sheet-pdf.service';
import { CostSheetService } from './cost-sheet.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission('inventory.manage')
@Controller('units/:unitId/cost-sheet')
export class CostSheetsController {
  constructor(
    private readonly costSheets: CostSheetService,
    private readonly pdf: CostSheetPdfService,
    private readonly prisma: PrismaService,
  ) {}

  /** The cost breakdown as JSON, for previewing in the unit panel. */
  @Get()
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('unitId') unitId: string,
  ) {
    return this.costSheets.build(user, unitId);
  }

  /**
   * Renders the branded PDF and records who issued it.
   *
   * Issuing is audited rather than silent: a cost sheet is a figure a buyer will
   * hold the developer to, so the record of who produced it and on what terms
   * has to survive.
   */
  @Post()
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('unitId') unitId: string,
    @Body() body: GenerateCostSheetInput,
    @Res() res: Response,
  ) {
    const sheet = await this.costSheets.build(user, unitId, body ?? {});
    const buffer = await this.pdf.generate(sheet);

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'cost_sheet.issued',
        entityType: 'Unit',
        entityId: unitId,
        newValues: {
          unitNumber: sheet.unitNumber,
          unitPrice: String(sheet.unitPrice),
          totalPayableByBuyer: String(sheet.totalPayableByBuyer),
          currency: sheet.currency,
          unconfirmedCodes: sheet.unconfirmedCodes.join(',') || 'none',
        },
      },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cost-sheet-unit-${sheet.unitNumber}.pdf"`,
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.end(buffer);
  }
}
