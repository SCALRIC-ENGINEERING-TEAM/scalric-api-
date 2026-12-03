import type { LeadInput } from './leads.schema.js';

export const LEADS_REPOSITORY = Symbol('LEADS_REPOSITORY');

export interface LeadsRepository {
  /** Saves the lead. Returns false when this person already signed up for this type. */
  create(lead: LeadInput): Promise<boolean>;
}

/**
 * Keeps leads in memory. For local development and tests only: everything is lost on restart.
 * Production must use Supabase, and the module refuses to start without it.
 */
export class MemoryLeadsRepository implements LeadsRepository {
  readonly rows = new Map<string, LeadInput & { createdAt: string }>();

  create(lead: LeadInput): Promise<boolean> {
    const key = `${lead.type}:${lead.email}`;
    if (this.rows.has(key)) return Promise.resolve(false);
    this.rows.set(key, { ...lead, createdAt: new Date().toISOString() });
    return Promise.resolve(true);
  }
}

/** Writes to the `leads` table through Supabase's REST interface with the service role key. */
export class SupabaseLeadsRepository implements LeadsRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  async create(lead: LeadInput): Promise<boolean> {
    const res = await fetch(`${this.url.replace(/\/$/, '')}/rest/v1/leads?on_conflict=email,type`, {
      method: 'POST',
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'Content-Type': 'application/json',
        // Ignore a repeat sign-up and tell us whether a row was really inserted.
        Prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify({
        type: lead.type,
        email: lead.email,
        name: lead.name ?? null,
        country: lead.country,
        source: lead.source,
        consent: lead.consent,
        consent_at: new Date().toISOString(),
        cookie_consent: lead.cookieConsent ?? null,
      }),
    });
    if (!res.ok) throw new Error(`Supabase insert failed with status ${res.status}`);
    const rows = (await res.json()) as unknown[];
    return rows.length > 0;
  }
}
