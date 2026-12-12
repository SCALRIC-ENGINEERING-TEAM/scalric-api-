import { describe, expect, it } from 'vitest';
import { AdminContentController } from '../src/modules/content/admin-content.controller.js';
import { MemoryContentRepository } from '../src/modules/content/content.repository.js';
import { PublicContentController } from '../src/modules/content/public-content.controller.js';
import { MemoryJobsRepository } from '../src/modules/jobs/jobs.repository.js';

const setup = () => {
  const repo = new MemoryContentRepository();
  const jobs = new MemoryJobsRepository();
  return {
    jobs,
    admin: new AdminContentController(repo),
    pub: new PublicContentController(repo, jobs),
  };
};

const event = {
  slug: 'cut-no-shows',
  title: 'Cut no-shows in half',
  type: 'webinar',
  topic: 'appointment reminders',
  startsAt: '2027-02-10T15:00:00Z',
  endsAt: '2027-02-10T16:00:00Z',
  timeZone: 'Europe/London',
  mode: 'online',
  joinUrl: 'https://example.com/join',
  summary: 'A practical session on reminders that people actually act on.',
  countries: ['us', 'uk'],
};

const post = {
  slug: 'reminders-that-work',
  title: 'Reminders that really work',
  excerpt: 'What we learned from sending a million appointment reminders.',
  body: 'x'.repeat(120),
  topic: 'operations',
  authorName: 'Priya Nair',
};

describe('content kinds', () => {
  it('creates a draft, publishes it, and shows it publicly only for its countries', async () => {
    const { admin, pub } = setup();
    const created = await admin.create('event', { data: event });
    expect(created.status).toBe('draft');
    expect((await pub.events('us')).items).toHaveLength(0);
    await admin.update('event', created.id, { status: 'published' });
    expect((await pub.events('us')).items).toHaveLength(1);
    expect((await pub.events('in')).items).toHaveLength(0);
  });

  it('rejects markup, non-https links, unknown fields and duplicates', async () => {
    const { admin } = setup();
    await expect(
      admin.create('event', { data: { ...event, title: '<b>Hi</b> there' } }),
    ).rejects.toThrow();
    await expect(
      admin.create('event', { data: { ...event, joinUrl: 'http://example.com' } }),
    ).rejects.toThrow();
    await expect(admin.create('event', { data: { ...event, extra: 1 } })).rejects.toThrow();
    await admin.create('event', { data: event });
    await expect(admin.create('event', { data: event })).rejects.toThrow(/already in use/);
    await expect(admin.create('nonsense', { data: event })).rejects.toThrow(/Not Found/);
  });

  it('only lets a post be published after review and approval', async () => {
    const { admin, pub } = setup();
    const p = await admin.create('post', { data: post });
    await expect(admin.update('post', p.id, { status: 'published' })).rejects.toThrow(/cannot go/);
    await admin.update('post', p.id, { status: 'in_review' });
    await admin.update('post', p.id, { status: 'approved' });
    await admin.update('post', p.id, { status: 'published' });
    expect((await pub.posts()).items).toHaveLength(1);
    await expect(admin.remove('post', p.id)).rejects.toThrow(/Only drafts/);
  });

  it('refuses redirects that could send people off site or to scripts', async () => {
    const { admin } = setup();
    for (const to of ['//evil.example', 'javascript:alert(1)', 'http://plain.example', '/a/../b']) {
      await expect(
        admin.create('redirect', { data: { from: '/old/', to, code: 301 } }),
      ).rejects.toThrow();
    }
    const ok = await admin.create('redirect', { data: { from: '/old/', to: '/new/', code: 301 } });
    expect(ok.status).toBe('active');
  });

  it('keeps admin users private and never deletes them', async () => {
    const { admin, pub } = setup();
    const u = await admin.create('admin_user', {
      data: {
        email: 'Ed@Example.com',
        name: 'Ed Editor',
        role: 'editor',
        passwordHash: 'scrypt$1$a$b',
      },
    });
    expect(u.data.email).toBe('ed@example.com');
    await expect(admin.remove('admin_user', u.id)).rejects.toThrow(/cannot be deleted/);
    expect(Object.keys(pub)).not.toContain('admin_user');
  });

  it('takes an application only for an open role, ignoring bots', async () => {
    const { admin, pub, jobs } = setup();
    const application = {
      jobSlug: 'senior-engineer',
      name: 'Asha Rao',
      email: 'asha@example.com',
      message: 'I have built booking software for ten years.',
      country: 'in',
      consent: true,
    };
    await expect(pub.apply(application)).rejects.toThrow(/not open/);
    const job = await jobs.create({
      slug: 'senior-engineer',
      title: 'Senior engineer',
      team: 'Engineering',
      location: 'Pune',
      locationCountry: 'in',
      type: 'Full time',
      remote: 'Hybrid',
      summary: 'Build booking and reminder software for clinics and studios.',
      responsibilities: [],
      requirements: [],
      niceToHave: [],
      benefits: [],
      countries: ['in'],
      validThrough: '2099-01-01',
    });
    await jobs.update(job.id, { status: 'open' });
    await expect(pub.apply(application)).resolves.toEqual({ accepted: true });
    await pub.apply({ ...application, website: 'spam' });
    expect((await admin.list('application')).items).toHaveLength(1);
  });
});
