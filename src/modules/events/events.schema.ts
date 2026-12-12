import { z } from 'zod';
import { DEMO_INDUSTRIES } from '../demos/demo.schema.js';
import { COUNTRY_CODES } from '../leads/leads.schema.js';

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

const tag = z
  .string()
  .max(200)
  .regex(/^[\w .,:+|/-]+$/);

/** Body of POST /v1/public/events/registrations. Unknown fields are rejected. */
export const eventRegistrationSchema = z
  .object({
    eventSlug: slug(80).min(1),
    firstName: line(1, 80),
    lastName: line(1, 80),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address'),
    company: line(2, 120),
    industry: z.enum(DEMO_INDUSTRIES),
    country: z.enum(COUNTRY_CODES),
    /** Separate, unticked box: other emails besides this event. */
    marketing: z.boolean(),
    source: slug(60).min(1),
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
    cookieConsent: z
      .object({
        analytics: z.boolean(),
        marketing: z.boolean(),
        version: z.number().int(),
        timestamp: z.iso.datetime(),
      })
      .strict()
      .nullish(),
    /** Honeypot. People never see this field. */
    website: z.string().max(200).optional(),
  })
  .strict();

export type EventRegistration = z.infer<typeof eventRegistrationSchema>;
