import { describe, expect, it } from 'vitest';
import { MemoryEventsRepository } from '../src/modules/events/events.repository.js';
import { eventRegistrationSchema } from '../src/modules/events/events.schema.js';
import { EventsService } from '../src/modules/events/events.service.js';

const valid = {
  eventSlug: 'cut-no-shows-webinar',
  firstName: ' Asha ',
  lastName: 'Rao',
  email: ' Asha@Example.COM ',
  company: 'Rao Dental',
  industry: 'healthcare-medical',
  country: 'uk',
  marketing: false,
  source: 'event-page',
  website: '',
};

const setup = () => {
  const repo = new MemoryEventsRepository();
  return { repo, service: new EventsService(repo) };
};

describe('eventRegistrationSchema', () => {
  it('trims and lowercases', () => {
    const parsed = eventRegistrationSchema.parse(valid);
    expect(parsed.firstName).toBe('Asha');
    expect(parsed.email).toBe('asha@example.com');
  });

  it.each([
    ['bad email', { ...valid, email: 'nope' }],
    ['markup in company', { ...valid, company: '<script>' }],
    ['line break in name', { ...valid, lastName: 'a\nBcc: x@y.com' }],
    ['unknown industry', { ...valid, industry: 'mining' }],
    ['bad event slug', { ...valid, eventSlug: '../admin' }],
    ['missing marketing choice', { ...valid, marketing: undefined }],
    ['unknown field', { ...valid, status: 'attended' }],
  ])('rejects %s', (_label, body) => {
    expect(eventRegistrationSchema.safeParse(body).success).toBe(false);
  });
});

describe('EventsService', () => {
  it('stores a registration once per person and event', async () => {
    const { repo, service } = setup();
    const body = eventRegistrationSchema.parse(valid);
    await service.register(body);
    await service.register(body);
    expect(repo.rows.size).toBe(1);
  });

  it('lets one person register for two events', async () => {
    const { repo, service } = setup();
    await service.register(eventRegistrationSchema.parse(valid));
    await service.register(eventRegistrationSchema.parse({ ...valid, eventSlug: 'second-event' }));
    expect(repo.rows.size).toBe(2);
  });

  it('drops a filled honeypot without storing anything', async () => {
    const { repo, service } = setup();
    await service.register(
      eventRegistrationSchema.parse({ ...valid, website: 'http://spam.test' }),
    );
    expect(repo.rows.size).toBe(0);
  });
});
