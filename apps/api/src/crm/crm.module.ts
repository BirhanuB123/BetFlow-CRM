import { Module } from '@nestjs/common';
import { ActivitiesModule } from './activities/activities.module';
import { CustomersModule } from './customers/customers.module';
import { DealsModule } from './deals/deals.module';
import { LeadsModule } from './leads/leads.module';
import { NotesModule } from './notes/notes.module';
import { TasksModule } from './tasks/tasks.module';
import { MeetingsModule } from './meetings/meetings.module';
import { CallsModule } from './calls/calls.module';
import { WorkspaceModule } from './workspace/workspace.module';

@Module({
  imports: [
    ActivitiesModule,
    CustomersModule,
    DealsModule,
    LeadsModule,
    NotesModule,
    TasksModule,
    MeetingsModule,
    CallsModule,
    WorkspaceModule,
  ],
  exports: [
    ActivitiesModule,
    CustomersModule,
    DealsModule,
    LeadsModule,
    NotesModule,
    TasksModule,
    MeetingsModule,
    CallsModule,
    WorkspaceModule,
  ],
})
export class CrmModule {}
