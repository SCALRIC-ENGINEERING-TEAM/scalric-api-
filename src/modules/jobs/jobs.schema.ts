import { z } from 'zod';
import { COUNTRY_CODES } from '../leads/leads.schema.js';

export const JOB_TYPES = ['Full time', 'Part time', 'Contract', 'Internship'] as const;
export const JOB_REMOTE = ['On site', 'Hybrid', 'Remote'] as const;
export const JOB_STATUSES = ['draft', 'open', 'closed'] as const;

/** One line of plain text: no markup and no control characters. */
const line = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .regex(/^[^\p{Cc}<>]*$/u, 'Remove special characters');

const bullets = (max: number) => z.array(line(3, 300)).max(max);

const today = () => new Date().toISOString().slice(0, 10);

export const jobBaseSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,80}$/, 'Use lowercase letters, numbers and hyphens'),
  title: line(3, 120),
  team: line(2, 80),
  location: line(2, 120),
  locationCountry: z.enum(COUNTRY_CODES),
  type: z.enum(JOB_TYPES),
  remote: z.enum(JOB_REMOTE),
  /** Only when it can be published, and it must match the page text. */
  salary: z
    .object({
      currency: z.string().regex(/^[A-Z]{3}$/),
      min: z.number().int().min(0).max(10_000_000),
      max: z.number().int().min(0).max(10_000_000),
      per: z.enum(['YEAR', 'MONTH', 'HOUR']),
    })
    .strict()
    .refine((s) => s.max >= s.min, 'The top of the range must be at least the bottom')
    .nullish(),
  summary: line(30, 600),
  responsibilities: bullets(12),
  requirements: bullets(12),
  niceToHave: bullets(8),
  benefits: bullets(12),
  countries: z.array(z.enum(COUNTRY_CODES)).min(1).max(4),
  validThrough: z.iso.date(),
});

/** Body to create a role. It starts as a draft. Unknown fields are rejected. */
export const jobCreateSchema = jobBaseSchema
  .extend({
    responsibilities: bullets(12).default([]),
    requirements: bullets(12).default([]),
    niceToHave: bullets(8).default([]),
    benefits: bullets(12).default([]),
  })
  .strict()
  .refine((j) => j.validThrough >= today(), {
    path: ['validThrough'],
    message: 'The closing date cannot be in the past',
  });

/** Body to edit a role: any of the fields, or a status change. */
export const jobUpdateSchema = jobBaseSchema
  .partial()
  .extend({ status: z.enum(JOB_STATUSES).optional() })
  .strict()
  .refine((j) => Object.keys(j).length > 0, 'Nothing to change');

export type JobInput = z.infer<typeof jobCreateSchema>;
export type JobUpdate = z.infer<typeof jobUpdateSchema>;
export type JobStatus = (typeof JOB_STATUSES)[number];

export interface JobRecord extends Omit<JobInput, 'salary'> {
  id: string;
  salary: NonNullable<JobInput['salary']> | null;
  status: JobStatus;
  datePosted: string | null;
  updatedAt: string;
}
