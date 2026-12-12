import type { ExecutionContext } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminInboxController } from '../src/modules/admin-inbox/admin-inbox.controller.js';
import { AdminKeyGuard } from '../src/modules/admin-inbox/admin-key.guard.js';
import { MemoryDemoRepository } from '../src/modules/demos/demo.repository.js';
import { MemoryEventsRepository } from '../src/modules/events/events.repository.js';
import { MemoryContactRepository } from '../src/modules/forms/contact.repository.js';
import { MemoryJobsRepository } from '../src/modules/jobs/jobs.repository.js';
import { MemoryLeadsRepository } from '../src/modules/leads/leads.repository.js';

const KEY = 'k'.repeat(40);

const context = (authorization?: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
  }) as unknown as ExecutionContext;

describe('admin key guard', () => {
  const guard = new AdminKeyGuard();
  afterEach(() => {
    delete process.env.ADMIN_API_KEY;
  });

  it('lets the right key in', () => {
    process.env.ADMIN_API_KEY = KEY;
    expect(guard.canActivate(context(`Bearer ${KEY}`))).toBe(true);
  });

  it('refuses a missing or wrong key', () => {
    process.env.ADMIN_API_KEY = KEY;
    expect(() => guard.canActivate(context())).toThrow();
    expect(() => guard.canActivate(context('Bearer nope'))).toThrow();
    expect(() => guard.canActivate(context(KEY))).toThrow();
  });

  it('behaves as if the route does not exist when no key is set', () => {
    expect(() => guard.canActivate(context(`Bearer ${KEY}`))).toThrow(/Not Found/);
  });
});

describe('admin inbox controller', () => {
  let contacts: MemoryContactRepository;
  let controller: AdminInboxController;

  beforeEach(async () => {
    contacts = new MemoryContactRepository();
    controller = new AdminInboxController(
      contacts,
      new MemoryLeadsRepository(),
      new MemoryDemoRepository(),
      new MemoryEventsRepository(),
      new MemoryJobsRepository(),
    );
    await contacts.create({
      name: 'Asha Rao',
      email: 'asha@example.com',
      topic: 'services',
      message: 'We would like a proposal for a booking app.',
      country: 'in',
      source: 'contact-page',
      consent: true,
    });
  });

  it('lists messages newest first with a status', async () => {
    const { items } = await controller.listContacts();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ email: 'asha@example.com', status: 'new' });
  });

  it('changes a status and rejects an unknown one or unknown id', async () => {
    const id = (await controller.listContacts()).items[0]!.id;
    await expect(controller.setContactStatus(id, { status: 'replied' })).resolves.toEqual({
      id,
      status: 'replied',
    });
    await expect(controller.setContactStatus(id, { status: 'bogus' })).rejects.toThrow();
    await expect(
      controller.setContactStatus('00000000-0000-4000-8000-000000000000', { status: 'read' }),
    ).rejects.toThrow(/Not Found/);
  });

  it('rejects a silly limit', async () => {
    await expect(controller.listLeads('9999')).rejects.toThrow();
  });

  describe('jobs', () => {
    const job = {
      slug: 'senior-engineer',
      title: 'Senior engineer',
      team: 'Engineering',
      location: 'Pune',
      locationCountry: 'in',
      type: 'Full time',
      remote: 'Hybrid',
      summary: 'Build booking and reminder software for clinics and studios.',
      responsibilities: ['Ship features end to end'],
      requirements: ['Five years building web products'],
      countries: ['in'],
      validThrough: '2099-01-01',
    };

    it('creates a draft, publishes it, and refuses a duplicate address name', async () => {
      const created = await controller.createJob(job);
      expect(created).toMatchObject({ status: 'draft', datePosted: null });
      await expect(controller.createJob(job)).rejects.toThrow(/already uses/);
      const opened = await controller.updateJob(created.id, { status: 'open' });
      expect(opened.datePosted).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const closed = await controller.updateJob(created.id, { status: 'closed' });
      expect(closed.status).toBe('closed');
      expect(closed.responsibilities).toEqual(job.responsibilities);
    });

    it('rejects markup, past dates and unknown fields', async () => {
      await expect(controller.createJob({ ...job, title: '<b>Hi</b> there' })).rejects.toThrow();
      await expect(controller.createJob({ ...job, validThrough: '2000-01-01' })).rejects.toThrow();
      await expect(controller.createJob({ ...job, admin: true })).rejects.toThrow();
      await expect(
        controller.updateJob('00000000-0000-4000-8000-000000000000', {}),
      ).rejects.toThrow();
    });
  });
});
