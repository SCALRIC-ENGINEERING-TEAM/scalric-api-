import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { offeredSlots, zonedToUtc } from '../src/modules/demos/availability.js';
import { MemoryDemoRepository } from '../src/modules/demos/demo.repository.js';
import { demoRequestSchema } from '../src/modules/demos/demo.schema.js';
import { DemoService } from '../src/modules/demos/demo.service.js';

const valid = {
  name: ' Asha Rao ',
  email: ' Asha@Example.COM ',
  company: 'Rao Dental',
  industry: 'healthcare-medical',
  location: 'uk',
  newsletter: false,
  country: 'uk',
  source: 'nav',
  website: '',
};
const now = new Date('2026-12-04T12:00:00Z'); // a Friday

const setup = () => {
  const repo = new MemoryDemoRepository();
  return { repo, service: new DemoService(repo) };
};

describe('demoRequestSchema', () => {
  it('trims and lowercases', () => {
    const parsed = demoRequestSchema.parse(valid);
    expect(parsed.name).toBe('Asha Rao');
    expect(parsed.email).toBe('asha@example.com');
  });

  it.each([
    ['bad email', { ...valid, email: 'nope' }],
    ['markup in company', { ...valid, company: '<script>' }],
    ['line break in name', { ...valid, name: 'a\nBcc: x@y.com' }],
    ['unknown industry', { ...valid, industry: 'mining' }],
    ['bad phone', { ...valid, phone: 'call me' }],
    ['bad source', { ...valid, source: 'Nav Bar!' }],
    ['unknown field', { ...valid, status: 'confirmed' }],
    ['unknown utm key', { ...valid, utm: { id: 'x' } }],
  ])('rejects %s', (_label, body) => {
    expect(demoRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('availability', () => {
  it('follows daylight saving in the market', () => {
    expect(new Date(zonedToUtc('2026-07-01', '10:00', 'Europe/London')).toISOString()).toBe(
      '2026-07-01T09:00:00.000Z',
    );
    expect(new Date(zonedToUtc('2026-12-01', '10:00', 'America/New_York')).toISOString()).toBe(
      '2026-12-01T15:00:00.000Z',
    );
    expect(new Date(zonedToUtc('2026-12-07', '10:00', 'Australia/Sydney')).toISOString()).toBe(
      '2026-12-06T23:00:00.000Z',
    );
  });

  it('offers weekdays only, with notice', () => {
    const slots = offeredSlots('uk', now);
    expect(slots[0]).toBe('2026-12-07T10:00:00.000Z');
    expect(slots.every((s) => ![0, 6].includes(new Date(s).getUTCDay()))).toBe(true);
    expect(new Set(slots.map((s) => s.slice(0, 10))).size).toBe(15);
    expect(slots.some((s) => s.startsWith('2026-12-25'))).toBe(false);
  });
});

describe('DemoService', () => {
  it('holds a time and removes it from the calendar', async () => {
    const { service } = setup();
    const ticket = await service.request(demoRequestSchema.parse(valid));
    const slot = offeredSlots('uk', now)[0]!;
    await service.hold(ticket.id, { token: ticket.token, slot }, now);
    expect((await service.openSlots('uk', now)).slots).not.toContain(slot);
  });

  it('never gives one time to two people', async () => {
    const { service } = setup();
    const first = await service.request(demoRequestSchema.parse(valid));
    const second = await service.request(
      demoRequestSchema.parse({ ...valid, email: 'b@example.com' }),
    );
    const slot = offeredSlots('uk', now)[0]!;
    await service.hold(first.id, { token: first.token, slot }, now);
    await expect(service.hold(second.id, { token: second.token, slot }, now)).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses a time the calendar does not offer', async () => {
    const { service } = setup();
    const ticket = await service.request(demoRequestSchema.parse(valid));
    await expect(
      service.hold(ticket.id, { token: ticket.token, slot: '2026-12-05T10:00:00.000Z' }, now),
    ).rejects.toThrow(ConflictException);
  });

  it('refuses another person’s token', async () => {
    const { service } = setup();
    const ticket = await service.request(demoRequestSchema.parse(valid));
    await expect(
      service.hold(ticket.id, { token: 'a'.repeat(43), slot: offeredSlots('uk', now)[0]! }, now),
    ).rejects.toThrow(NotFoundException);
  });

  it('limits how many times one address can hold', async () => {
    const { service } = setup();
    const slots = offeredSlots('uk', now);
    for (const slot of slots.slice(0, 2)) {
      const t = await service.request(demoRequestSchema.parse(valid));
      await service.hold(t.id, { token: t.token, slot }, now);
    }
    const third = await service.request(demoRequestSchema.parse(valid));
    await expect(
      service.hold(third.id, { token: third.token, slot: slots[2]! }, now),
    ).rejects.toThrow(ConflictException);
  });

  it('stores nothing for a bot, and drops ad ids without marketing consent', async () => {
    const { repo, service } = setup();
    await service.request(demoRequestSchema.parse({ ...valid, website: 'spam' }));
    expect(repo.rows.size).toBe(0);
    await service.request(demoRequestSchema.parse({ ...valid, clickIds: { gclid: 'abc' } }));
    expect([...repo.rows.values()][0]?.clickIds).toBeUndefined();
  });
});
