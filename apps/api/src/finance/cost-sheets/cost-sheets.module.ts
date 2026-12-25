import { Module } from '@nestjs/common';
import { AuthModule } from '../../core/auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { PaymentsModule } from '../payments/payments.module';
import { CostSheetPdfService } from './cost-sheet-pdf.service';
import { CostSheetService } from './cost-sheet.service';
import { CostSheetsController } from './cost-sheets.controller';

@Module({
  imports: [DatabaseModule, AuthModule, PaymentsModule],
  controllers: [CostSheetsController],
  providers: [CostSheetService, CostSheetPdfService],
  exports: [CostSheetService, CostSheetPdfService],
})
export class CostSheetsModule {}
