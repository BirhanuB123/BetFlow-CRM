import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UnitsService } from './units.service';
import { UnitMatchService } from './unit-match.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import type {
  CreateUnitInput,
  UpdateUnitInput,
  UpdateUnitStatusInput,
} from './units.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission('inventory.manage')
@Controller('units')
export class UnitsController {
  constructor(
    private readonly units: UnitsService,
    private readonly matches: UnitMatchService,
  ) {}

  @Get('stacking-plan')
  getStackingPlan() {
    return this.units.getStackingPlan();
  }

  /**
   * Available units that fit a buyer's stated preferences, read from their most
   * recent site visit.
   */
  @Get('match/:entityType/:entityId')
  match(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.matches.forContact(entityType, entityId);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('floorId') floorId?: string,
  ) {
    return this.units.list({ status, floorId });
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.units.get(id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateUnitInput,
  ) {
    return this.units.create(user.id, body);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateUnitStatusInput,
  ) {
    return this.units.updateStatus(user.id, id, body.status);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateUnitInput,
  ) {
    return this.units.update(user.id, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.units.remove(user.id, id);
  }
}
