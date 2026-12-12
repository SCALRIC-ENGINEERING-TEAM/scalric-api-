import { randomUUID } from 'node:crypto';
import type { ContactMessage } from './contact.schema.js';

export const CONTACT_STATUSES = ['new', 'read', 'replied', 'archived'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

/** A stored message as the admin sees it. No consent or cookie detail. */
export interface ContactRecord {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  country: string;
  source: string;
  service: string | null;
  intent: string | null;
  status: ContactStatus;
  createdAt: string;
}

export const CONTACT_REPOSITORY = Symbol('CONTACT_REPOSITORY');

export interface ContactRepository {
  create(message: ContactMessage): Promise<void>;
  list(limit: number): Promise<ContactRecord[]>;
  /** False when no message has this id. */
  setStatus(id: string, status: ContactStatus): Promise<boolean>;
}

/** For local development and tests only: everything is lost on restart. */
export class MemoryContactRepository implements ContactRepository {
  readonly rows: (ContactMessage & { id: string; status: ContactStatus; createdAt: string })[] = [];

  create(message: ContactMessage): Promise<void> {
    this.rows.push({
      ...message,
      id: randomUUID(),
      status: 'new',
      createdAt: new Date().toISOString(),
    });
    return Promise.resolve();
  }

  list(limit: number): Promise<ContactRecord[]> {
    return Promise.resolve(
      [...this.rows]
        .reverse()
        .slice(0, limit)
        .map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          topic: r.topic,
          message: r.message,
          country: r.country,
          source: r.source,
          service: r.service ?? null,
          intent: r.intent ?? null,
          status: r.status,
          createdAt: r.createdAt,
        })),
    );
  }

  setStatus(id: string, status: ContactStatus): Promise<boolean> {
    const row = this.rows.find((r) => r.id === id);
    if (row) row.status = status;
    return Promise.resolve(Boolean(row));
  }
}

/** Writes to `contact_messages` through Supabase's REST interface with the service role key. */
export class SupabaseContactRepository implements ContactRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  async create(message: ContactMessage): Promise<void> {
    const res = await fetch(`${this.url.replace(/\/$/, '')}/rest/v1/contact_messages`, {
      method: 'POST',
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        name: message.name,
        email: message.email,
        topic: message.topic,
        message: message.message,
        country: message.country,
        source: message.source,
        service: message.service ?? null,
        intent: message.intent ?? null,
        consent_at: new Date().toISOString(),
        cookie_consent: message.cookieConsent ?? null,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Supabase insert failed with status ${res.status}`);
  }

  async list(limit: number): Promise<ContactRecord[]> {
    const res = await fetch(
      `${this.url.replace(/\/$/, '')}/rest/v1/contact_messages?select=id,name,email,topic,message,country,source,service,intent,status,created_at&order=created_at.desc&limit=${limit}`,
      {
        headers: { apikey: this.serviceKey, Authorization: `Bearer ${this.serviceKey}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Supabase read failed with status ${res.status}`);
    const rows = (await res.json()) as (Omit<ContactRecord, 'createdAt'> & {
      created_at: string;
    })[];
    return rows.map(({ created_at, ...r }) => ({ ...r, createdAt: created_at }));
  }

  async setStatus(id: string, status: ContactStatus): Promise<boolean> {
    const res = await fetch(
      `${this.url.replace(/\/$/, '')}/rest/v1/contact_messages?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: this.serviceKey,
          Authorization: `Bearer ${this.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({ status }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Supabase update failed with status ${res.status}`);
    return ((await res.json()) as unknown[]).length > 0;
  }
}
