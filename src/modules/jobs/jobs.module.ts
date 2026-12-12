import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import {
  JOBS_REPOSITORY,
  MemoryJobsRepository,
  SupabaseJobsRepository,
  type JobsRepository,
} from './jobs.repository.js';
import { PublicJobsController } from './public-jobs.controller.js';

/** Open roles: written and published in the admin, listed on the careers pages. */
@Module({
  controllers: [PublicJobsController],
  providers: [
    {
      provide: JOBS_REPOSITORY,
      useFactory: (): JobsRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseJobsRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryJobsRepository();
      },
    },
  ],
  exports: [JOBS_REPOSITORY],
})
export class JobsModule {}
