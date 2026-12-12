import { z } from 'zod';
import { COUNTRY_CODES } from '../leads/leads.schema.js';

export const CONTACT_TOPICS = [
  'products',
  'services',
  'support',
  'partnership',
  'media',
  'security',
  'careers',
  'other',
] as const;

/** Line breaks and tabs stay; every other control character is removed. */
const cleanText = (value: string) =>
  value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .trim();

/** Body of POST /v1/public/contact. Unknown fields are rejected. */
export const contactSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .regex(/^[^\p{Cc}<>]+$/u, 'Enter a valid name'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address'),
    topic: z.enum(CONTACT_TOPICS),
    message: z.string().max(4000).transform(cleanText).pipe(z.string().min(10).max(2000)),
    country: z.enum(COUNTRY_CODES),
    source: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9-]+$/),
    consent: z.literal(true, { error: 'Consent is required' }),
    /** The service page the enquiry came from, as its address name. */
    service: z
      .string()
      .trim()
      .max(60)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    /** Whether the visitor asked to talk or asked for a written proposal. */
    intent: z.enum(['talk', 'proposal']).optional(),
    /** Honeypot. People never see this field. */
    website: z.string().max(200).optional(),
    cookieConsent: z
      .object({
        analytics: z.boolean(),
        marketing: z.boolean(),
        version: z.number().int(),
        timestamp: z.iso.datetime(),
      })
      .strict()
      .nullish(),
  })
  .strict();

export type ContactMessage = z.infer<typeof contactSchema>;
