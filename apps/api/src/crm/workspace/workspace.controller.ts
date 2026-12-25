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
import {
  SAVED_FILTER_ENTITIES,
  type CreateSavedFilterInput,
  type LogNextActionInput,
  type SavedFilterEntity,
  type UpdateSavedFilterInput,
} from '@betflow/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { AuthenticatedUser } from '../../core/auth/auth.types';
import { ContactTimelineService } from './contact-timeline.service';
import { DuplicateCheckService } from './duplicate-check.service';
import { NextActionService } from './next-action.service';
import { SavedFiltersService } from './saved-filters.service';
import { SearchService } from './search.service';
import { TodayService } from './today.service';

const MAX_QUEUE_LIMIT = 200;

@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission('leads.manage')
@Controller('workspace')
export class WorkspaceController {
  constructor(
    private readonly today: TodayService,
    private readonly savedFilters: SavedFiltersService,
    private readonly nextAction: NextActionService,
    private readonly searchService: SearchService,
    private readonly timelines: ContactTimelineService,
    private readonly duplicates: DuplicateCheckService,
  ) {}

  /**
   * Command palette search across leads, customers, deals and units. Each kind
   * is gated on the permission its own module requires.
   */
  @Get('search')
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') q: string,
    @Query('limit') limit?: string,
  ) {
    return this.searchService.search(user, q, this.parseLimit(limit, 25));
  }

  /** Merged, newest-first timeline for one lead or contact. */
  @Get('timeline/:entityType/:entityId')
  timeline(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    return this.timelines.timeline(entityType, entityId, {
      limit: this.parseLimit(limit, 100),
      before,
    });
  }

  /** Advisory duplicate check by phone, for the lead form. */
  @Get('duplicate-check')
  duplicateCheck(@Query('phone') phone?: string) {
    return this.duplicates.byPhone(phone);
  }

  /** The ordered Today queue for the signed-in user. */
  @Get('today')
  queue(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
  ) {
    return this.today.queue(user, this.parseLimit(limit));
  }

  @Get('saved-filters')
  listSavedFilters(
    @CurrentUser() user: AuthenticatedUser,
    @Query('entityType') entityType?: string,
  ) {
    return this.savedFilters.list(user, this.parseEntity(entityType));
  }

  @Post('saved-filters')
  createSavedFilter(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateSavedFilterInput,
  ) {
    return this.savedFilters.create(user, body);
  }

  @Patch('saved-filters/:id')
  updateSavedFilter(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateSavedFilterInput,
  ) {
    return this.savedFilters.update(user, id, body);
  }

  @Delete('saved-filters/:id')
  removeSavedFilter(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.savedFilters.remove(user, id);
  }

  /** Record the agreed next step after logging a call, meeting, or visit. */
  @Post('next-action')
  recordNextAction(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: LogNextActionInput,
  ) {
    return this.nextAction.record(user, body);
  }

  private parseLimit(raw?: string, max = MAX_QUEUE_LIMIT): number | undefined {
    if (raw === undefined || raw === '') return undefined;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
      throw new BadRequestException(
        `limit must be an integer between 1 and ${max}`,
      );
    }
    return parsed;
  }

  private parseEntity(raw?: string): SavedFilterEntity {
    if (!raw) return 'Lead';
    if (!SAVED_FILTER_ENTITIES.includes(raw as SavedFilterEntity)) {
      throw new BadRequestException(
        `entityType must be one of: ${SAVED_FILTER_ENTITIES.join(', ')}`,
      );
    }
    return raw as SavedFilterEntity;
  }
}
