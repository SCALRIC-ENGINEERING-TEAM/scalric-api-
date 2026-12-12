import { Module } from '@nestjs/common';
import { loadEnv } from '../../config/env.js';
import {
  CONTACT_REPOSITORY,
  MemoryContactRepository,
  SupabaseContactRepository,
  type ContactRepository,
} from './contact.repository.js';
import { ContactService } from './contact.service.js';
import { PublicContactController } from './public-contact.controller.js';

/** Public forms. Contact messages now; form definitions come with the admin. */
@Module({
  controllers: [PublicContactController],
  providers: [
    ContactService,
    {
      provide: CONTACT_REPOSITORY,
      useFactory: (): ContactRepository => {
        const env = loadEnv();
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          return new SupabaseContactRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        }
        if (env.NODE_ENV === 'production') {
          throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
        }
        return new MemoryContactRepository();
      },
    },
  ],
  exports: [ContactService, CONTACT_REPOSITORY],
})
export class FormsModule {}
