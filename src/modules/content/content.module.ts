import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import { JobsModule } from '../jobs/jobs.module.js';
import { AdminContentController } from './admin-content.controller.js';
import { AdminKeyGuard } from '../admin-inbox/admin-key.guard.js';
import {
  CONTENT_REPOSITORY,
  MemoryContentRepository,
  SupabaseContentRepository,
  type ContentRepository,
} from './content.repository.js';
import { PublicContentController } from './public-content.controller.js';

/** Events, partners, redirects, campaigns, posts, applications, admin users and the audit log. */
@Module({
  imports: [JobsModule],
  controllers: [AdminContentController, PublicContentController],
  providers: [
    AdminKeyGuard,
    {
      provide: CONTENT_REPOSITORY,
      useFactory: (): ContentRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseContentRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryContentRepository();
      },
    },
  ],
  exports: [CONTENT_REPOSITORY],
})
export class ContentModule {}
