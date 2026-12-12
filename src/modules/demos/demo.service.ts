import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AVAILABILITY, offeredSlots, type Market } from './availability.js';
import { DEMO_REPOSITORY, type DemoRecord, type DemoRepository } from './demo.repository.js';
import type { DemoDetails, DemoRequest, DemoSlotChoice } from './demo.schema.js';

const FREE_MAIL = new Set([
  'aol.com',
  'gmail.com',
  'hotmail.com',
  'icloud.com',
  'live.com',
  'outlook.com',
  'proton.me',
  'protonmail.com',
  'yahoo.com',
]);

/** One address may hold this many future times, so a single person cannot fill the calendar. */
const MAX_UPCOMING = 2;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export interface DemoTicket {
  id: string;
  /** Proves later steps come from the person who sent the first one. Only its hash is stored. */
  token: string;
}

@Injectable()
export class DemoService {
  private readonly logger = new Logger(DemoService.name);

  constructor(@Inject(DEMO_REPOSITORY) private readonly repository: DemoRepository) {}

  /** Names and addresses are never written to the logs. */
  async request(demo: DemoRequest): Promise<DemoTicket> {
    const ticket = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
    // A filled honeypot means a bot. It gets a normal-looking answer and nothing is stored.
    if (demo.website) {
      this.logger.warn(`demo request dropped as spam (${demo.country})`);
      return ticket;
    }
    await this.repository.create({
      ...demo,
      // Ad click ids are kept only when the visitor allowed marketing cookies.
      clickIds: demo.cookieConsent?.marketing ? demo.clickIds : undefined,
      id: ticket.id,
      tokenHash: hash(ticket.token),
      freeEmail: FREE_MAIL.has(demo.email.split('@')[1] ?? ''),
    });
    this.logger.log(`demo request from ${demo.source} (${demo.country}, ${demo.industry})`);
    return ticket;
  }

  async openSlots(market: Market, now = new Date()) {
    const held = new Set(await this.repository.heldSlots(now.toISOString()));
    return {
      timeZone: AVAILABILITY.timeZones[market],
      minutes: AVAILABILITY.minutes,
      slots: offeredSlots(market, now).filter((slot) => !held.has(slot)),
    };
  }

  async hold(id: string, { token, slot }: DemoSlotChoice, now = new Date()): Promise<string> {
    const record = await this.authorise(id, token);
    const wanted = new Date(slot).toISOString();
    // Only a time the calendar offers for this market can be held.
    const refused =
      !offeredSlots(record.country, now).includes(wanted) ||
      (await this.repository.countUpcoming(record.email, id, now.toISOString())) >= MAX_UPCOMING ||
      !(await this.repository.hold(id, wanted));
    if (refused) throw new ConflictException('That time is not available. Choose another one.');
    this.logger.log(`demo time requested (${record.country})`);
    return wanted;
  }

  async addDetails(id: string, { token, ...details }: DemoDetails): Promise<void> {
    await this.authorise(id, token);
    await this.repository.saveDetails(id, details);
  }

  /** A wrong id and a wrong token get the same answer. */
  private async authorise(id: string, token: string): Promise<DemoRecord> {
    const record = await this.repository.find(id);
    const given = Buffer.from(hash(token));
    if (!record || !timingSafeEqual(given, Buffer.from(record.tokenHash))) {
      throw new NotFoundException('Demo request not found');
    }
    return record;
  }
}
