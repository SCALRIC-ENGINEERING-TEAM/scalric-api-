import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import {
  DEMO_REPOSITORY,
  MemoryDemoRepository,
  SupabaseDemoRepository,
  type DemoRepository,
} from './demo.repository.js';
import { DemoService } from './demo.service.js';
import { PublicDemoController } from './public-demo.controller.js';

/** Book a demo: the request, the time chosen and the optional questions. */
@Module({
  controllers: [PublicDemoController],
  providers: [
    DemoService,
    {
      provide: DEMO_REPOSITORY,
      useFactory: (): DemoRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseDemoRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryDemoRepository();
      },
    },
  ],
  exports: [DemoService, DEMO_REPOSITORY],
})
export class DemosModule {}
