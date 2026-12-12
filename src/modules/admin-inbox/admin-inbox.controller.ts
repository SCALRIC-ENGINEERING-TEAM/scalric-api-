import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { z } from 'zod';
import { DEMO_REPOSITORY, type DemoRepository } from '../demos/demo.repository.js';
import { EVENTS_REPOSITORY, type EventsRepository } from '../events/events.repository.js';
import {
  CONTACT_REPOSITORY,
  CONTACT_STATUSES,
  type ContactRepository,
} from '../forms/contact.repository.js';
import { LEADS_REPOSITORY, type LeadsRepository } from '../leads/leads.repository.js';
import { JOBS_REPOSITORY, SlugTakenError, type JobsRepository } from '../jobs/jobs.repository.js';
import { jobCreateSchema, jobUpdateSchema } from '../jobs/jobs.schema.js';
import { AdminKeyGuard } from './admin-key.guard.js';

const limitSchema = z.coerce.number().int().min(1).max(500).default(200);
const statusSchema = z.object({ status: z.enum(CONTACT_STATUSES) }).strict();

/** Read access to what visitors submitted, for the admin backend only. */
@ApiExcludeController()
@UseGuards(AdminKeyGuard)
@Controller('admin/inbox')
export class AdminInboxController {
  constructor(
    @Inject(CONTACT_REPOSITORY) private readonly contacts: ContactRepository,
    @Inject(LEADS_REPOSITORY) private readonly leads: LeadsRepository,
    @Inject(DEMO_REPOSITORY) private readonly demos: DemoRepository,
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(JOBS_REPOSITORY) private readonly jobs: JobsRepository,
  ) {}

  private limit(raw: string | undefined): number {
    const parsed = limitSchema.safeParse(raw);
    if (!parsed.success) throw new BadRequestException('limit must be between 1 and 500');
    return parsed.data;
  }

  @Get('contacts')
  async listContacts(@Query('limit') limit?: string) {
    return { items: await this.contacts.list(this.limit(limit)) };
  }

  @Patch('contacts/:id')
  async setContactStatus(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: unknown) {
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('status is not valid');
    if (!(await this.contacts.setStatus(id, parsed.data.status))) throw new NotFoundException();
    return { id, status: parsed.data.status };
  }

  @Get('leads')
  async listLeads(@Query('limit') limit?: string) {
    return { items: await this.leads.list(this.limit(limit)) };
  }

  @Get('demos')
  async listDemos(@Query('limit') limit?: string) {
    return { items: await this.demos.list(this.limit(limit)) };
  }

  @Get('event-registrations')
  async listEventRegistrations(@Query('limit') limit?: string) {
    return { items: await this.events.list(this.limit(limit)) };
  }

  @Get('jobs')
  async listJobs() {
    return { items: await this.jobs.list() };
  }

  @Post('jobs')
  async createJob(@Body() body: unknown) {
    const parsed = jobCreateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(this.problems(parsed.error));
    return this.guardSlug(() => this.jobs.create(parsed.data));
  }

  @Patch('jobs/:id')
  async updateJob(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: unknown) {
    const parsed = jobUpdateSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(this.problems(parsed.error));
    const job = await this.guardSlug(() => this.jobs.update(id, parsed.data));
    if (!job) throw new NotFoundException();
    return job;
  }

  private problems(error: z.ZodError): string[] {
    return error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
  }

  private async guardSlug<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (e instanceof SlugTakenError)
        throw new ConflictException('Another role already uses this address name');
      throw e;
    }
  }
}
