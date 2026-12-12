import { z } from 'zod';

export const LEAD_TYPES = ['newsletter', 'demo', 'trial', 'contact', 'partner', 'talent'] as const;
export const COUNTRY_CODES = ['us', 'uk', 'au', 'in'] as const;

/** Body of POST /v1/public/leads. Unknown fields are rejected. */
export const leadSchema = z
  .object({
    type: z.enum(LEAD_TYPES),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address'),
    name: z.string().trim().max(120).optional(),
    country: z.enum(COUNTRY_CODES),
    source: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9-]+$/),
    consent: z.literal(true, { error: 'Consent is required' }),
    cookieConsent: z.record(z.string(), z.unknown()).nullish(),
  })
  .strict();

export type LeadInput = z.infer<typeof leadSchema>;
