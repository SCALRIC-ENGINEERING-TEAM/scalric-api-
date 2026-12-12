import { describe, expect, it } from 'vitest';
import { leadSchema } from '../src/modules/leads/leads.schema.js';
import { MemoryLeadsRepository } from '../src/modules/leads/leads.repository.js';
import { LeadsService } from '../src/modules/leads/leads.service.js';

const valid = {
  type: 'newsletter',
  email: '  Person@Example.COM ',
  country: 'in',
  source: 'footer-newsletter',
  consent: true,
};

describe('leadSchema', () => {
  it('trims and lowercases the email', () => {
    expect(leadSchema.parse(valid).email).toBe('person@example.com');
  });
  it('accepts a talent network sign-up', () => {
    const body = { ...valid, type: 'talent', source: 'careers-talent-network' };
    expect(leadSchema.parse(body).type).toBe('talent');
  });
  it.each([
    ['bad email', { ...valid, email: 'nope' }],
    ['no consent', { ...valid, consent: false }],
    ['unknown country', { ...valid, country: 'de' }],
    ['unknown field', { ...valid, admin: true }],
    ['bad source', { ...valid, source: 'Footer Newsletter!' }],
  ])('rejects %s', (_name, body) => {
    expect(leadSchema.safeParse(body).success).toBe(false);
  });
});

describe('LeadsService', () => {
  it('stores a person once per type', async () => {
    const repo = new MemoryLeadsRepository();
    const service = new LeadsService(repo);
    await service.capture(leadSchema.parse(valid));
    await service.capture(leadSchema.parse({ ...valid, email: 'person@example.com' }));
    expect(repo.rows.size).toBe(1);
  });
});
