import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { COUNTRY_CODES } from '../leads/leads.schema.js';
import { JOBS_REPOSITORY, type JobsRepository } from './jobs.repository.js';

@ApiTags('public')
@Controller('public/jobs')
export class PublicJobsController {
  constructor(@Inject(JOBS_REPOSITORY) private readonly jobs: JobsRepository) {}

  @Get()
  @ApiOperation({ summary: 'Open roles, optionally for one country' })
  async list(@Query('country') country?: string) {
    const open = await this.jobs.listOpen(new Date().toISOString().slice(0, 10));
    const items = COUNTRY_CODES.some((c) => c === country)
      ? open.filter((j) => j.countries.some((c) => c === country))
      : open;
    return {
      items: items.map(({ id: _id, status: _status, updatedAt: _updatedAt, ...job }) => job),
    };
  }
}
