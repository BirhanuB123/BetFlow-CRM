import { Module } from '@nestjs/common';
import { AuthModule } from '../../core/auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { InventoryGateway } from './inventory.gateway';
import { UnitsController } from './units.controller';
import { UnitsService } from './units.service';
import { UnitMatchService } from './unit-match.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [UnitsController],
  providers: [UnitsService, InventoryGateway, UnitMatchService],
  exports: [UnitsService, InventoryGateway, UnitMatchService],
})
export class UnitsModule {}
