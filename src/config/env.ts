import { z } from 'zod';

/**
 * Every environment variable the API reads, validated once at start-up.
 * A bad or missing value stops the server immediately with a clear message,
 * instead of failing later in the middle of a request.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  // Browser origins allowed to call the public API, comma separated.
  WEB_ORIGINS: z.string().default('http://localhost:3000'),

  // Database (Supabase PostgreSQL). Required once the data layer is wired in.
  DATABASE_URL: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Bearer key the admin backend presents to read the inbox. Unset leaves the admin routes closed.
  ADMIN_API_KEY: z.string().min(32).optional(),

  // Queues and webhooks
  REDIS_URL: z.string().optional(),
  WEB_REVALIDATE_URL: z.string().optional(),
  WEBHOOK_SIGNING_SECRET: z.string().optional(),

  // Public form protection and monitoring
  TURNSTILE_SECRET_KEY: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
