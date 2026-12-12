import { Inject, Injectable, Logger } from '@nestjs/common';
import { EVENTS_REPOSITORY, type EventsRepository } from './events.repository.js';
import type { EventRegistration } from './events.schema.js';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(@Inject(EVENTS_REPOSITORY) private readonly repository: EventsRepository) {}

  /**
   * The caller always gets the same answer whether or not the address was already registered,
   * so nobody can use this to find out who is attending. Names and addresses are never logged.
   */
  async register(registration: EventRegistration): Promise<void> {
    // A filled honeypot means a bot. It gets a normal-looking answer and nothing is stored.
    if (registration.website) {
      this.logger.warn(`event registration dropped as spam (${registration.country})`);
      return;
    }
    const isNew = await this.repository.register(registration);
    this.logger.log(
      `registration for ${registration.eventSlug} from ${registration.source} (${registration.country}): ${isNew ? 'new' : 'repeat'}`,
    );
  }
}
