import { Module } from '@nestjs/common';
import { AuthModule } from '../../core/auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { ContactTimelineService } from './contact-timeline.service';
import { DuplicateCheckService } from './duplicate-check.service';
import { NextActionService } from './next-action.service';
import { SavedFiltersService } from './saved-filters.service';
import { SearchService } from './search.service';
import { TodayService } from './today.service';
import { WorkspaceController } from './workspace.controller';

const services = [
  TodayService,
  SavedFiltersService,
  NextActionService,
  SearchService,
  ContactTimelineService,
  DuplicateCheckService,
];

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [WorkspaceController],
  providers: services,
  exports: services,
})
export class WorkspaceModule {}
