import { BadRequestException, Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { contactSchema } from './contact.schema.js';
import { ContactService } from './contact.service.js';

@ApiTags('public')
@Controller('public/contact')
export class PublicContactController {
  constructor(private readonly contact: ContactService) {}

  @Post()
  @HttpCode(202)
  // Tighter than the global limit: 3 messages a minute from one address.
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: 'Send a message from the website contact form' })
  async create(@Body() body: unknown): Promise<{ accepted: true }> {
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`),
      );
    }
    await this.contact.receive(parsed.data);
    return { accepted: true };
  }
}
