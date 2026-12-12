import { z } from 'zod';
import { COUNTRY_CODES } from '../leads/leads.schema.js';

export const DEMO_INDUSTRIES = [
  'healthcare-medical',
  'education-training',
  'sports-fitness',
  'travel-tourism',
  'home-property',
  'restaurants-food',
  'other',
] as const;

export const DEMO_LOCATIONS = ['us', 'uk', 'au', 'in', 'other'] as const;
export const DEMO_ROLES = ['owner', 'manager', 'operations', 'it', 'other'] as const;
export const DEMO_SIZES = ['1', '2-5', '6-20', '21+'] as const;

/** One line of plain text: no markup and no control characters. */
const line = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}<>]*$/u, 'Remove special characters');

const slug = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[a-z0-9-]+$/);

/** Campaign values come from ad links, so only a short, harmless character set is kept. */
const tag = z
  .string()
  .max(200)
  .regex(/^[\w .,:+|/-]+$/);

const cookieConsent = z
  .object({
    analytics: z.boolean(),
    marketing: z.boolean(),
    version: z.number().int(),
    timestamp: z.iso.datetime(),
  })
  .strict();

/** Step one. Unknown fields are rejected. */
export const demoRequestSchema = z
  .object({
    name: line(2, 120),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address'),
    company: line(2, 120),
    industry: z.enum(DEMO_INDUSTRIES),
    location: z.enum(DEMO_LOCATIONS),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d][\d ().-]{5,29}$/, 'Enter a valid phone number')
      .optional(),
    newsletter: z.boolean(),
    country: z.enum(COUNTRY_CODES),
    source: slug(60),
    campaign: slug(60).optional(),
    utm: z
      .object({
        source: tag.optional(),
        medium: tag.optional(),
        campaign: tag.optional(),
        term: tag.optional(),
        content: tag.optional(),
      })
      .strict()
      .optional(),
    clickIds: z
      .object({ gclid: tag.optional(), gbraid: tag.optional(), wbraid: tag.optional() })
      .strict()
      .optional(),
    cookieConsent: cookieConsent.nullish(),
    /** Honeypot. People never see this field. */
    website: z.string().max(200).optional(),
  })
  .strict();

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const demoSlotSchema = z.object({ token, slot: z.iso.datetime() }).strict();

/** Optional questions asked after a time is chosen. */
export const demoDetailsSchema = z
  .object({
    token,
    role: z.enum(DEMO_ROLES).optional(),
    locations: z.enum(DEMO_SIZES).optional(),
    tools: line(0, 200).optional(),
    notes: z
      .string()
      .max(2000)
      .transform((value) =>
        value
          .replace(/\r\n?/g, '\n')
          .replace(/[^\P{Cc}\n\t]/gu, '')
          .trim(),
      )
      .pipe(z.string().max(1000))
      .optional(),
  })
  .strict();

export type DemoRequest = z.infer<typeof demoRequestSchema>;
export type DemoSlotChoice = z.infer<typeof demoSlotSchema>;
export type DemoDetails = z.infer<typeof demoDetailsSchema>;
