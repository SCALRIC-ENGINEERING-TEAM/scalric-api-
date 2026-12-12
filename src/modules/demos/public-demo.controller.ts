import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { COUNTRY_CODES } from '../leads/leads.schema.js';
import { demoDetailsSchema, demoRequestSchema, demoSlotSchema } from './demo.schema.js';
import { DemoService, type DemoTicket } from './demo.service.js';

function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException(
      parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`),
    );
  }
  return parsed.data;
}

@ApiTags('public')
@Controller('public/demo')
export class PublicDemoController {
  constructor(private readonly demos: DemoService) {}

  @Get('slots')
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ summary: 'Demo times that can still be requested for a country' })
  slots(@Query('country') country: unknown) {
    return this.demos.openSlots(parse(z.enum(COUNTRY_CODES), country));
  }

  @Post()
  @HttpCode(201)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Step one of booking a demo: who is asking' })
  create(@Body() body: unknown): Promise<DemoTicket> {
    return this.demos.request(parse(demoRequestSchema, body));
  }

  @Post(':id/slot')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 6 } })
  @ApiOperation({ summary: 'Request a demo time, or change it' })
  async slot(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return { slot: await this.demos.hold(id, parse(demoSlotSchema, body)) };
  }

  @Post(':id/details')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Optional questions that help prepare the demo' })
  async details(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<{ accepted: true }> {
    await this.demos.addDetails(id, parse(demoDetailsSchema, body));
    return { accepted: true };
  }
}
