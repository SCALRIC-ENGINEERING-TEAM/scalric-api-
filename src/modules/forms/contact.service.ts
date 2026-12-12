import { Inject, Injectable, Logger } from '@nestjs/common';
import { CONTACT_REPOSITORY, type ContactRepository } from './contact.repository.js';
import type { ContactMessage } from './contact.schema.js';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(@Inject(CONTACT_REPOSITORY) private readonly repository: ContactRepository) {}

  /** Names, addresses and message text are never written to the logs. */
  async receive(message: ContactMessage): Promise<void> {
    // A filled honeypot means a bot. It gets the normal answer and nothing is stored.
    if (message.website) {
      this.logger.warn(`contact message dropped as spam (${message.country})`);
      return;
    }
    await this.repository.create(message);
    this.logger.log(`contact message about ${message.topic} (${message.country})`);
  }
}
