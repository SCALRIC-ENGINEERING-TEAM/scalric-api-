import type { Type } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { RolesModule } from './roles/roles.module.js';
import { ServiceAccountsModule } from './service-accounts/service-accounts.module.js';
import { PagesModule } from './pages/pages.module.js';
import { ProductsModule } from './products/products.module.js';
import { IndustriesModule } from './industries/industries.module.js';
import { ServicesModule } from './services/services.module.js';
import { PostsModule } from './posts/posts.module.js';
import { AuthorsModule } from './authors/authors.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { LeadsModule } from './leads/leads.module.js';
import { DemosModule } from './demos/demos.module.js';
import { EventsModule } from './events/events.module.js';
import { FormsModule } from './forms/forms.module.js';
import { CampaignsModule } from './campaigns/campaigns.module.js';
import { RedirectsModule } from './redirects/redirects.module.js';
import { CountriesModule } from './countries/countries.module.js';
import { MediaModule } from './media/media.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';
import { AuditModule } from './audit/audit.module.js';
import { ContentModule } from './content/content.module.js';
import { AdminInboxModule } from './admin-inbox/admin-inbox.module.js';

/** Every feature module, registered in one place. Add new modules here. */
export const featureModules: Type<unknown>[] = [
  AuthModule,
  UsersModule,
  RolesModule,
  ServiceAccountsModule,
  PagesModule,
  ProductsModule,
  IndustriesModule,
  ServicesModule,
  PostsModule,
  AuthorsModule,
  CategoriesModule,
  JobsModule,
  ApplicationsModule,
  LeadsModule,
  DemosModule,
  EventsModule,
  FormsModule,
  CampaignsModule,
  RedirectsModule,
  CountriesModule,
  MediaModule,
  WebhooksModule,
  AuditModule,
  AdminInboxModule,
  ContentModule,
];
