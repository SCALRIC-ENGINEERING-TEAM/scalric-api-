import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JOBS_REPOSITORY, type JobsRepository } from '../jobs/jobs.repository.js';
import { COUNTRY_CODES } from '../leads/leads.schema.js';
import { KINDS, type Kind } from './content.kinds.js';
import {
  CONTENT_REPOSITORY,
  type ContentRecord,
  type ContentRepository,
} from './content.repository.js';

const toPublic = (r: ContentRecord) => ({ ...r.data, status: r.status, updatedAt: r.updatedAt });

/** What the website may read: published records only, and never anything private. */
@ApiTags('public')
@Controller('public')
export class PublicContentController {
  constructor(
    @Inject(CONTENT_REPOSITORY) private readonly repository: ContentRepository,
    @Inject(JOBS_REPOSITORY) private readonly jobs: JobsRepository,
  ) {}

  private async published(kind: Kind, country?: string) {
    const def = KINDS[kind];
    const rows = await this.repository.list(
      kind,
      500,
      'publicStatuses' in def ? def.publicStatuses : [],
    );
    const inCountry = COUNTRY_CODES.some((c) => c === country)
      ? rows.filter((r) => !Array.isArray(r.data.countries) || r.data.countries.includes(country))
      : rows;
    return { items: inCountry.map(toPublic) };
  }

  @Get('events')
  @ApiOperation({ summary: 'Published events, optionally for one country' })
  events(@Query('country') country?: string) {
    return this.published('event', country);
  }

  @Get('partners')
  @ApiOperation({ summary: 'Published partners, optionally for one country' })
  partners(@Query('country') country?: string) {
    return this.published('partner', country);
  }

  @Get('posts')
  @ApiOperation({ summary: 'Published articles' })
  posts() {
    return this.published('post');
  }

  @Get('redirects')
  @ApiOperation({ summary: 'Active redirects' })
  redirects() {
    return this.published('redirect');
  }

  @Post('applications')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Apply for an open role' })
  async apply(@Body() body: unknown): Promise<{ accepted: true }> {
    const { website, ...rest } = (body && typeof body === 'object' ? body : {}) as Record<
      string,
      unknown
    >;
    // A filled honeypot means a bot. It gets the normal answer and nothing is stored.
    if (typeof website === 'string' && website.length > 0) return { accepted: true };
    const parsed = KINDS.application.schema.safeParse(rest);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`),
      );
    }
    const open = await this.jobs.listOpen(new Date().toISOString().slice(0, 10));
    if (!open.some((j) => j.slug === parsed.data.jobSlug)) {
      throw new BadRequestException('This role is not open');
    }
    await this.repository.create('application', KINDS.application.initial, parsed.data, undefined);
    return { accepted: true };
  }
}
