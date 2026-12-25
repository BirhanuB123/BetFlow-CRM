import { Module } from '@nestjs/common';
import { PaymentsModule } from './payments/payments.module';
import { ContractsModule } from './contracts/contracts.module';
import { CostSheetsModule } from './cost-sheets/cost-sheets.module';

@Module({
  imports: [PaymentsModule, ContractsModule, CostSheetsModule],
  exports: [PaymentsModule, ContractsModule, CostSheetsModule],
})
export class FinanceModule {}
