import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import {
  EVENTS_REPOSITORY,
  MemoryEventsRepository,
  SupabaseEventsRepository,
  type EventsRepository,
} from './events.repository.js';
import { EventsService } from './events.service.js';
import { PublicEventsController } from './public-events.controller.js';

/** Event and webinar registrations. The admin will plug in here to manage events and attendance. */
@Module({
  controllers: [PublicEventsController],
  providers: [
    EventsService,
    {
      provide: EVENTS_REPOSITORY,
      useFactory: (): EventsRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseEventsRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryEventsRepository();
      },
    },
  ],
  exports: [EventsService, EVENTS_REPOSITORY],
})
export class EventsModule {}
