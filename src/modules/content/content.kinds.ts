import { z } from 'zod';
import { COUNTRY_CODES } from '../leads/leads.schema.js';

/** One line of plain text: no markup and no control characters. */
const line = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}<>]*$/u, 'Remove special characters');

/** Longer text keeps line breaks; markup and other control characters are removed. */
const text = (min: number, max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((v) =>
      v
        .replace(/\r\n?/g, '\n')
        .replace(/[^\P{Cc}\n\t]/gu, '')
        .replace(/[<>]/g, '')
        .trim(),
    )
    .pipe(z.string().min(min).max(max));

const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{3,80}$/, 'Use lowercase letters, numbers and hyphens');

/** Only https addresses, so nothing can point a visitor at a script or an unencrypted page. */
const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => u.startsWith('https://'), 'Use an https:// address');

const countries = z.array(z.enum(COUNTRY_CODES)).min(1).max(4);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address');

/** A path on our own site, or an https address. Never `//host`, `javascript:` or similar. */
const redirectTarget = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      (/^\/(?!\/)[^\s\\<>"']*$/.test(v) && !v.includes('..')) ||
      (/^https:\/\/[^\s\\<>"']+$/.test(v) && URL.canParse(v)),
    'Use a path such as /pricing/ or an https:// address',
  );

export const ROLES = ['admin', 'editor', 'publisher', 'author', 'hr', 'marketing', 'seo'] as const;

export interface KindDefinition {
  schema: z.ZodType<Record<string, unknown>>;
  statuses: readonly [string, ...string[]];
  /** The field that must be unique inside the kind, if any. */
  unique?: string;
  /** Status given on creation. */
  initial: string;
  /** Whether the public website may read records in these statuses. */
  publicStatuses?: readonly string[];
  /** Fields removed before a record leaves the API publicly. */
  secret?: readonly string[];
}

const obj = <T extends z.ZodRawShape>(shape: T) =>
  z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;

export const KINDS = {
  event: {
    schema: obj({
      slug,
      title: line(3, 140),
      type: z.enum(['webinar', 'workshop', 'conference', 'meetup', 'launch']),
      topic: line(3, 80),
      startsAt: z.iso.datetime({ offset: true }),
      endsAt: z.iso.datetime({ offset: true }),
      timeZone: z
        .string()
        .regex(/^[A-Za-z_]+(\/[A-Za-z_+-]+){0,2}$/, 'Use a time zone such as Europe/London'),
      mode: z.enum(['online', 'in-person', 'hybrid']),
      location: line(0, 160).optional(),
      joinUrl: httpsUrl.optional(),
      registrationOpens: z.iso.datetime({ offset: true }).optional(),
      recordingUrl: httpsUrl.optional(),
      summary: line(30, 300),
      description: text(0, 6000).optional(),
      host: line(2, 120).optional(),
      learn: z.array(line(3, 200)).max(8).default([]),
      audience: z.array(line(3, 200)).max(8).default([]),
      /** One per line: "10:00 | Title | Speaker" (speaker optional). */
      agenda: z.array(line(3, 300)).max(20).default([]),
      /** One per line: "Question | Answer". */
      faq: z.array(line(5, 800)).max(10).default([]),
      /** One per line: "Name | Role | Organisation | Short bio". */
      speakers: z.array(line(2, 600)).max(10).default([]),
      countries,
    }),
    statuses: ['draft', 'published', 'cancelled', 'archived'],
    unique: 'slug',
    initial: 'draft',
    publicStatuses: ['published', 'cancelled'],
  },
  partner: {
    schema: obj({
      slug,
      name: line(2, 100),
      type: z.enum(['technology', 'integration', 'agency', 'reseller']),
      summary: line(30, 300),
      website: httpsUrl,
      logoUrl: httpsUrl.optional(),
      countries,
    }),
    statuses: ['draft', 'published', 'archived'],
    unique: 'slug',
    initial: 'draft',
    publicStatuses: ['published'],
  },
  redirect: {
    schema: obj({
      from: z
        .string()
        .trim()
        .max(300)
        .regex(/^\/[a-z0-9\-._~/%]*$/i, 'Start with / and use a plain path')
        .refine((v) => !v.includes('//') && !v.includes('..'), 'Use a plain path'),
      to: redirectTarget.optional(),
      code: z.union([z.literal(301), z.literal(302), z.literal(410)]),
      note: line(0, 200).optional(),
    }),
    statuses: ['active', 'disabled'],
    unique: 'from',
    initial: 'active',
    publicStatuses: ['active'],
  },
  campaign: {
    schema: obj({
      slug,
      name: line(3, 120),
      channel: z.enum(['google', 'meta', 'linkedin', 'email', 'partner', 'other']),
      utmCampaign: z
        .string()
        .trim()
        .regex(/^[a-z0-9_-]{2,80}$/, 'Use lowercase letters, numbers, hyphens and underscores'),
      landingPath: z
        .string()
        .trim()
        .max(200)
        .regex(/^\/[a-z0-9\-._~/]*$/i, 'Start with / and use a plain path'),
      startsOn: z.iso.date(),
      endsOn: z.iso.date().optional(),
      notes: text(0, 2000).optional(),
    }),
    statuses: ['draft', 'active', 'paused', 'ended'],
    unique: 'slug',
    initial: 'draft',
  },
  post: {
    schema: obj({
      slug,
      title: line(10, 120),
      excerpt: line(30, 300),
      body: text(100, 50000),
      topic: z
        .string()
        .trim()
        .regex(/^[a-z0-9-]{2,60}$/),
      authorName: line(2, 100),
      seoTitle: line(0, 70).optional(),
      seoDescription: line(0, 170).optional(),
      source: z.enum(['admin', 'scalric-one']).default('admin'),
    }),
    statuses: ['draft', 'in_review', 'approved', 'published', 'archived'],
    unique: 'slug',
    initial: 'draft',
    publicStatuses: ['published'],
  },
  application: {
    schema: obj({
      jobSlug: slug,
      name: line(2, 120),
      email,
      phone: line(5, 30).optional(),
      linkUrl: httpsUrl.optional(),
      message: text(10, 3000),
      country: z.enum(COUNTRY_CODES),
      consent: z.literal(true),
    }),
    statuses: ['new', 'reviewing', 'interview', 'offer', 'hired', 'rejected', 'archived'],
    initial: 'new',
  },
  admin_user: {
    schema: obj({
      email,
      name: line(2, 100),
      role: z.enum(ROLES),
      passwordHash: z.string().max(400),
      mustChangePassword: z.boolean().default(false),
      totpSecret: z
        .string()
        .regex(/^[A-Z2-7]{16,}$/)
        .optional(),
    }),
    statuses: ['active', 'disabled'],
    unique: 'email',
    initial: 'active',
    secret: ['passwordHash', 'totpSecret'],
  },
  audit: {
    schema: obj({
      actor: line(1, 120),
      action: line(1, 80),
      target: line(0, 120).optional(),
      ip: line(0, 80),
    }),
    statuses: ['recorded'],
    initial: 'recorded',
  },
} satisfies Record<string, KindDefinition>;

export type Kind = keyof typeof KINDS;
export const KIND_NAMES = Object.keys(KINDS) as Kind[];
export const isKind = (value: string): value is Kind => value in KINDS;
