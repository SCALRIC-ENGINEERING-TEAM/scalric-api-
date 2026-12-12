import type { EventRegistration } from './events.schema.js';

export interface EventRegistrationRecord {
  eventSlug: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  industry: string;
  country: string;
  marketing: boolean;
  source: string;
  createdAt: string;
}

export const EVENTS_REPOSITORY = Symbol('EVENTS_REPOSITORY');

export interface EventsRepository {
  /** Saves the registration. Returns false when this person already registered for this event. */
  register(registration: EventRegistration): Promise<boolean>;
  list(limit: number): Promise<EventRegistrationRecord[]>;
}

/** For local development and tests only: everything is lost on restart. */
export class MemoryEventsRepository implements EventsRepository {
  readonly rows = new Map<string, EventRegistration & { createdAt: string }>();

  register(registration: EventRegistration): Promise<boolean> {
    const key = `${registration.eventSlug}:${registration.email}`;
    if (this.rows.has(key)) return Promise.resolve(false);
    this.rows.set(key, { ...registration, createdAt: new Date().toISOString() });
    return Promise.resolve(true);
  }

  list(limit: number): Promise<EventRegistrationRecord[]> {
    return Promise.resolve(
      [...this.rows.values()]
        .reverse()
        .slice(0, limit)
        .map((r) => ({
          eventSlug: r.eventSlug,
          firstName: r.firstName,
          lastName: r.lastName,
          email: r.email,
          company: r.company,
          industry: r.industry,
          country: r.country,
          marketing: r.marketing,
          source: r.source,
          createdAt: r.createdAt,
        })),
    );
  }
}

/** Writes to `event_registrations` through Supabase's REST interface with the service role key. */
export class SupabaseEventsRepository implements EventsRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  async register(r: EventRegistration): Promise<boolean> {
    const res = await fetch(
      `${this.url.replace(/\/$/, '')}/rest/v1/event_registrations?on_conflict=event_slug,email`,
      {
        method: 'POST',
        headers: {
          apikey: this.serviceKey,
          Authorization: `Bearer ${this.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=representation',
        },
        body: JSON.stringify({
          event_slug: r.eventSlug,
          first_name: r.firstName,
          last_name: r.lastName,
          email: r.email,
          company: r.company,
          industry: r.industry,
          country: r.country,
          marketing: r.marketing,
          source: r.source,
          utm: r.utm ?? null,
          notice_at: new Date().toISOString(),
          cookie_consent: r.cookieConsent ?? null,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Supabase insert failed with status ${res.status}`);
    const rows = (await res.json()) as unknown[];
    return rows.length > 0;
  }

  async list(limit: number): Promise<EventRegistrationRecord[]> {
    const res = await fetch(
      `${this.url.replace(/\/$/, '')}/rest/v1/event_registrations?select=event_slug,first_name,last_name,email,company,industry,country,marketing,source,created_at&order=created_at.desc&limit=${limit}`,
      {
        headers: { apikey: this.serviceKey, Authorization: `Bearer ${this.serviceKey}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Supabase read failed with status ${res.status}`);
    const rows = (await res.json()) as {
      event_slug: string;
      first_name: string;
      last_name: string;
      email: string;
      company: string;
      industry: string;
      country: string;
      marketing: boolean;
      source: string;
      created_at: string;
    }[];
    return rows.map((r) => ({
      eventSlug: r.event_slug,
      firstName: r.first_name,
      lastName: r.last_name,
      email: r.email,
      company: r.company,
      industry: r.industry,
      country: r.country,
      marketing: r.marketing,
      source: r.source,
      createdAt: r.created_at,
    }));
  }
}
