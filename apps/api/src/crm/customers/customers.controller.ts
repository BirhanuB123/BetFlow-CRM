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
import { CustomersService } from './customers.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from './customers.types';

@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission('leads.manage')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  /**
   * Paginated customers for tables and smart lists. Returns a
   * PaginatedResponse envelope — use GET /customers/options for picker lists.
   */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') search?: string,
    @Query('accountId') accountId?: string,
    @Query('smartList') smartList?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customers.list(user, {
      search,
      accountId,
      smartList,
      page: this.parsePositiveInt(page, 'page'),
      limit: this.parsePositiveInt(limit, 'limit'),
    });
  }

  /** Lightweight id/name/phone rows for dropdowns. */
  @Get('options')
  options() {
    return this.customers.listOptions();
  }

  /** Built-in smart lists with live counts plus the user's saved filters. */
  @Get('smart-lists')
  smartLists(@CurrentUser() user: AuthenticatedUser) {
    return this.customers.smartLists(user);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.customers.get(id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateCustomerInput,
  ) {
    return this.customers.create(user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateCustomerInput,
  ) {
    return this.customers.update(user.id, id, body);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.customers.remove(user.id, id);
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
