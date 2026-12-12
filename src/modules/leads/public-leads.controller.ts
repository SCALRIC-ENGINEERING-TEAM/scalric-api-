import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LeadsService } from './leads.service.js';
import { leadSchema } from './leads.schema.js';

@ApiTags('public')
@Controller('public/leads')
export class PublicLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  @HttpCode(202)
  // Tighter than the global limit: 5 sign-ups a minute from one address.
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({
    summary:
      'Capture a newsletter or talent network sign-up, or a demo, trial, contact or partner request',
  })
  async create(@Body() body: unknown): Promise<{ accepted: true }> {
    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`),
      );
    }
    await this.leads.capture(parsed.data);
    return { accepted: true };
  }
}
