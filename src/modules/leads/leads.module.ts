import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import {
  LEADS_REPOSITORY,
  MemoryLeadsRepository,
  SupabaseLeadsRepository,
  type LeadsRepository,
} from './leads.repository.js';
import { LeadsService } from './leads.service.js';
import { PublicLeadsController } from './public-leads.controller.js';

/** Newsletter sign-ups now; demo, trial, contact and partner requests use the same endpoint. */
@Module({
  controllers: [PublicLeadsController],
  providers: [
    LeadsService,
    {
      provide: LEADS_REPOSITORY,
      useFactory: (): LeadsRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseLeadsRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryLeadsRepository();
      },
    },
  ],
  exports: [LeadsService, LEADS_REPOSITORY],
})
export class LeadsModule {}
