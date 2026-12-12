import { describe, expect, it } from 'vitest';
import { MemoryContactRepository } from '../src/modules/forms/contact.repository.js';
import { contactSchema } from '../src/modules/forms/contact.schema.js';
import { ContactService } from '../src/modules/forms/contact.service.js';

const valid = {
  name: '  Asha Rao ',
  email: ' Asha@Example.COM ',
  topic: 'services',
  message: 'We need help with bookings.\r\nPlease get in touch.',
  country: 'in',
  source: 'contact-page',
  consent: true,
  website: '',
  cookieConsent: null,
};

describe('contactSchema', () => {
  it('trims, lowercases the email and normalises line breaks', () => {
    const parsed = contactSchema.parse(valid);
    expect(parsed.name).toBe('Asha Rao');
    expect(parsed.email).toBe('asha@example.com');
    expect(parsed.message).toBe('We need help with bookings.\nPlease get in touch.');
  });

  it('accepts the service page and intent of an enquiry', () => {
    const parsed = contactSchema.parse({ ...valid, service: 'ai-automation', intent: 'proposal' });
    expect(parsed.service).toBe('ai-automation');
    expect(parsed.intent).toBe('proposal');
  });

  it('removes control characters from the message', () => {
    const parsed = contactSchema.parse({ ...valid, message: 'Hello\u0000 there\u0007 team' });
    expect(parsed.message).toBe('Hello there team');
  });

  it.each([
    ['bad email', { ...valid, email: 'nope' }],
    ['markup in name', { ...valid, name: '<b>x</b>' }],
    ['line break in name', { ...valid, name: 'a\nBcc: x@y.com' }],
    ['unknown topic', { ...valid, topic: 'sales' }],
    ['short message', { ...valid, message: '     hi     ' }],
    ['long message', { ...valid, message: 'a'.repeat(2001) }],
    ['no consent', { ...valid, consent: false }],
    ['unknown country', { ...valid, country: 'de' }],
    ['unknown field', { ...valid, status: 'replied' }],
    ['markup in service', { ...valid, service: '<b>x</b>' }],
    ['unknown intent', { ...valid, intent: 'buy' }],
    ['unexpected consent data', { ...valid, cookieConsent: { anything: 'goes' } }],
  ])('rejects %s', (_label, body) => {
    expect(contactSchema.safeParse(body).success).toBe(false);
  });
});

describe('ContactService', () => {
  it('stores a real message', async () => {
    const repo = new MemoryContactRepository();
    await new ContactService(repo).receive(contactSchema.parse(valid));
    expect(repo.rows).toHaveLength(1);
  });

  it('silently drops a message that fills the honeypot', async () => {
    const repo = new MemoryContactRepository();
    await new ContactService(repo).receive(contactSchema.parse({ ...valid, website: 'spam' }));
    expect(repo.rows).toHaveLength(0);
  });
});
