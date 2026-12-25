import {
  BadRequestException,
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
import { LeadsService } from './leads.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import type {
  ConvertLeadInput,
  CreateLeadInput,
  UpdateLeadInput,
  UpdateLeadStatusInput,
} from './leads.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission('leads.manage')
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  /**
   * Paginated leads for tables and smart lists. Returns a
   * PaginatedResponse envelope — use GET /leads/options for picker lists.
   */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') search?: string,
    @Query('status') status?: string,
    @Query('sourceId') sourceId?: string,
    @Query('ownerId') ownerId?: string,
    @Query('smartList') smartList?: string,
    @Query('origin') origin?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.leads.list(user, {
      search,
      status,
      sourceId,
      ownerId,
      smartList,
      origin,
      page: this.parsePositiveInt(page, 'page'),
      limit: this.parsePositiveInt(limit, 'limit'),
    });
  }

  /** Lightweight id/name/phone rows for dropdowns. */
  @Get('options')
  options(@CurrentUser() user: AuthenticatedUser) {
    return this.leads.listOptions(user);
  }

  /** Built-in smart lists with live counts plus the user's saved filters. */
  @Get('smart-lists')
  smartLists(@CurrentUser() user: AuthenticatedUser) {
    return this.leads.smartLists(user);
  }

  @Get('sources')
  sources() {
    return this.leads.listSources();
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateLeadInput,
  ) {
    return this.leads.create(user.id, body);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateLeadStatusInput,
  ) {
    return this.leads.updateStatus(user, id, body.status);
  }

  @Post(':id/convert')
  convert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: ConvertLeadInput,
  ) {
    return this.leads.convert(user, id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateLeadInput,
  ) {
    return this.leads.update(user, id, body);
  }

  @Delete(':id')
  @RequirePermission('leads.manage')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.leads.remove(user, id);
  }

  private parsePositiveInt(raw: string | undefined, field: string) {
    if (raw === undefined || raw === '') return undefined;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer`);
    }
    return parsed;
  }
}
