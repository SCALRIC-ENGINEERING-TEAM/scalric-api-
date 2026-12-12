import { Inject, Injectable, Logger } from '@nestjs/common';
import { LEADS_REPOSITORY, type LeadsRepository } from './leads.repository.js';
import type { LeadInput } from './leads.schema.js';

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(@Inject(LEADS_REPOSITORY) private readonly repository: LeadsRepository) {}

  /**
   * The caller always gets the same answer whether or not the address was already on the list,
   * so nobody can use this to find out who is subscribed.
   */
  async capture(lead: LeadInput): Promise<void> {
    const isNew = await this.repository.create(lead);
    this.logger.log(
      `${lead.type} lead from ${lead.source} (${lead.country}): ${isNew ? 'new' : 'repeat'}`,
    );
  }
}
