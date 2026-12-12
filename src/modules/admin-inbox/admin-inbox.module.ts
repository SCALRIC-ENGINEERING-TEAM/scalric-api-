import { Module } from '@nestjs/common';
import { DemosModule } from '../demos/demos.module.js';
import { EventsModule } from '../events/events.module.js';
import { FormsModule } from '../forms/forms.module.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { LeadsModule } from '../leads/leads.module.js';
import { AdminInboxController } from './admin-inbox.controller.js';
import { AdminKeyGuard } from './admin-key.guard.js';

/** What visitors sent through the website, readable by the admin backend with its key. */
@Module({
  imports: [FormsModule, LeadsModule, DemosModule, EventsModule, JobsModule],
  controllers: [AdminInboxController],
  providers: [AdminKeyGuard],
})
export class AdminInboxModule {}
