import type { DemoDetails, DemoRequest } from './demo.schema.js';

export const DEMO_REPOSITORY = Symbol('DEMO_REPOSITORY');

export interface DemoSummary {
  id: string;
  name: string;
  email: string;
  company: string;
  industry: string;
  location: string;
  country: string;
  phone: string | null;
  source: string;
  campaign: string | null;
  slotAt: string | null;
  status: string;
  createdAt: string;
}

export interface DemoRecord {
  id: string;
  tokenHash: string;
  email: string;
  country: DemoRequest['country'];
  slotAt: string | null;
}

export type NewDemo = DemoRequest & { id: string; tokenHash: string; freeEmail: boolean };

export interface DemoRepository {
  create(demo: NewDemo): Promise<void>;
  find(id: string): Promise<DemoRecord | null>;
  /** Start times already held, from `fromIso` onwards. */
  heldSlots(fromIso: string): Promise<string[]>;
  /** How many other requests from this address hold a time after `fromIso`. */
  countUpcoming(email: string, exceptId: string, fromIso: string): Promise<number>;
  /** Holds the time for this request. False when someone else already has it. */
  hold(id: string, slotAt: string): Promise<boolean>;
  saveDetails(id: string, details: Omit<DemoDetails, 'token'>): Promise<void>;
  list(limit: number): Promise<DemoSummary[]>;
}

/** For local development and tests only: everything is lost on restart. */
export class MemoryDemoRepository implements DemoRepository {
  readonly rows = new Map<
    string,
    NewDemo & {
      slotAt: string | null;
      createdAt: string;
      details?: Omit<DemoDetails, 'token'>;
    }
  >();

  create(demo: NewDemo): Promise<void> {
    this.rows.set(demo.id, { ...demo, slotAt: null, createdAt: new Date().toISOString() });
    return Promise.resolve();
  }

  list(limit: number): Promise<DemoSummary[]> {
    return Promise.resolve(
      [...this.rows.values()]
        .reverse()
        .slice(0, limit)
        .map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          company: r.company,
          industry: r.industry,
          location: r.location,
          country: r.country,
          phone: r.phone ?? null,
          source: r.source,
          campaign: r.campaign ?? null,
          slotAt: r.slotAt,
          status: r.slotAt ? 'time_requested' : 'new',
          createdAt: r.createdAt,
        })),
    );
  }

  find(id: string): Promise<DemoRecord | null> {
    return Promise.resolve(this.rows.get(id) ?? null);
  }

  heldSlots(fromIso: string): Promise<string[]> {
    return Promise.resolve(
      [...this.rows.values()].flatMap((r) => (r.slotAt && r.slotAt >= fromIso ? [r.slotAt] : [])),
    );
  }

  countUpcoming(email: string, exceptId: string, fromIso: string): Promise<number> {
    return Promise.resolve(
      [...this.rows.values()].filter(
        (r) => r.email === email && r.id !== exceptId && r.slotAt !== null && r.slotAt >= fromIso,
      ).length,
    );
  }

  hold(id: string, slotAt: string): Promise<boolean> {
    const row = this.rows.get(id);
    const taken = [...this.rows.values()].some((r) => r.id !== id && r.slotAt === slotAt);
    if (!row || taken) return Promise.resolve(false);
    row.slotAt = slotAt;
    return Promise.resolve(true);
  }

  saveDetails(id: string, details: Omit<DemoDetails, 'token'>): Promise<void> {
    const row = this.rows.get(id);
    if (row) row.details = details;
    return Promise.resolve();
  }
}

/** Writes to `demo_requests` through Supabase's REST interface with the service role key. */
export class SupabaseDemoRepository implements DemoRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  private request(query: string, init: RequestInit = {}): Promise<Response> {
    return fetch(`${this.url.replace(/\/$/, '')}/rest/v1/demo_requests${query}`, {
      ...init,
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      signal: AbortSignal.timeout(10_000),
    });
  }

  private async rows<T>(query: string): Promise<T[]> {
    const res = await this.request(query);
    if (!res.ok) throw new Error(`Supabase read failed with status ${res.status}`);
    return (await res.json()) as T[];
  }

  private async update(id: string, body: object): Promise<Response> {
    return this.request(`?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async create(demo: NewDemo): Promise<void> {
    const res = await this.request('', {
      method: 'POST',
      body: JSON.stringify({
        id: demo.id,
        token_hash: demo.tokenHash,
        name: demo.name,
        email: demo.email,
        free_email: demo.freeEmail,
        company: demo.company,
        industry: demo.industry,
        location: demo.location,
        phone: demo.phone ?? null,
        newsletter: demo.newsletter,
        country: demo.country,
        source: demo.source,
        campaign: demo.campaign ?? null,
        utm: demo.utm ?? null,
        click_ids: demo.clickIds ?? null,
        notice_at: new Date().toISOString(),
        cookie_consent: demo.cookieConsent ?? null,
      }),
    });
    if (!res.ok) throw new Error(`Supabase insert failed with status ${res.status}`);
  }

  async find(id: string): Promise<DemoRecord | null> {
    const [row] = await this.rows<{
      id: string;
      token_hash: string;
      email: string;
      country: DemoRecord['country'];
      slot_at: string | null;
    }>(`?id=eq.${encodeURIComponent(id)}&select=id,token_hash,email,country,slot_at`);
    return row
      ? {
          id: row.id,
          tokenHash: row.token_hash,
          email: row.email,
          country: row.country,
          slotAt: row.slot_at,
        }
      : null;
  }

  async heldSlots(fromIso: string): Promise<string[]> {
    const rows = await this.rows<{ slot_at: string }>(
      `?select=slot_at&status=neq.cancelled&slot_at=gte.${encodeURIComponent(fromIso)}`,
    );
    return rows.map((r) => new Date(r.slot_at).toISOString());
  }

  async countUpcoming(email: string, exceptId: string, fromIso: string): Promise<number> {
    const rows = await this.rows<{ id: string }>(
      `?select=id&status=neq.cancelled&email=eq.${encodeURIComponent(email)}` +
        `&id=neq.${encodeURIComponent(exceptId)}&slot_at=gte.${encodeURIComponent(fromIso)}`,
    );
    return rows.length;
  }

  async hold(id: string, slotAt: string): Promise<boolean> {
    const res = await this.update(id, { slot_at: slotAt, status: 'time_requested' });
    // 409: the unique index says another request got there first.
    if (res.status === 409) return false;
    if (!res.ok) throw new Error(`Supabase update failed with status ${res.status}`);
    return true;
  }

  async saveDetails(id: string, details: Omit<DemoDetails, 'token'>): Promise<void> {
    const res = await this.update(id, {
      role: details.role ?? null,
      locations: details.locations ?? null,
      tools: details.tools ?? null,
      notes: details.notes ?? null,
    });
    if (!res.ok) throw new Error(`Supabase update failed with status ${res.status}`);
  }

  async list(limit: number): Promise<DemoSummary[]> {
    const rows = await this.rows<{
      id: string;
      name: string;
      email: string;
      company: string;
      industry: string;
      location: string;
      country: string;
      phone: string | null;
      source: string;
      campaign: string | null;
      slot_at: string | null;
      status: string;
      created_at: string;
    }>(
      `?select=id,name,email,company,industry,location,country,phone,source,campaign,slot_at,status,created_at&order=created_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      company: r.company,
      industry: r.industry,
      location: r.location,
      country: r.country,
      phone: r.phone,
      source: r.source,
      campaign: r.campaign,
      slotAt: r.slot_at,
      status: r.status,
      createdAt: r.created_at,
    }));
  }
}
