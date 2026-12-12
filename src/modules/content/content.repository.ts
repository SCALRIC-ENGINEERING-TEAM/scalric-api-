import { randomUUID } from 'node:crypto';
import type { Kind } from './content.kinds.js';

export const CONTENT_REPOSITORY = Symbol('CONTENT_REPOSITORY');

export class UniqueTakenError extends Error {}

export interface ContentRecord {
  id: string;
  kind: Kind;
  status: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ContentRepository {
  list(kind: Kind, limit: number, statuses?: readonly string[]): Promise<ContentRecord[]>;
  get(kind: Kind, id: string): Promise<ContentRecord | null>;
  /** Throws UniqueTakenError when `unique` is already used inside the kind. */
  create(
    kind: Kind,
    status: string,
    data: Record<string, unknown>,
    unique: string | undefined,
  ): Promise<ContentRecord>;
  update(
    kind: Kind,
    id: string,
    change: { status?: string; data?: Record<string, unknown> },
    unique: string | undefined,
  ): Promise<ContentRecord | null>;
  remove(kind: Kind, id: string): Promise<boolean>;
}

const uniqueValue = (data: Record<string, unknown>, unique: string | undefined) =>
  unique && typeof data[unique] === 'string' ? (data[unique] as string) : null;

/** For local development and tests only: everything is lost on restart. */
export class MemoryContentRepository implements ContentRepository {
  private readonly rows = new Map<string, ContentRecord>();

  list(kind: Kind, limit: number, statuses?: readonly string[]): Promise<ContentRecord[]> {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((r) => r.kind === kind && (!statuses || statuses.includes(r.status)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit),
    );
  }

  get(kind: Kind, id: string): Promise<ContentRecord | null> {
    const row = this.rows.get(id);
    return Promise.resolve(row && row.kind === kind ? row : null);
  }

  private taken(
    kind: Kind,
    unique: string | undefined,
    data: Record<string, unknown>,
    id?: string,
  ) {
    const value = uniqueValue(data, unique);
    return (
      value !== null &&
      [...this.rows.values()].some(
        (r) => r.kind === kind && r.id !== id && uniqueValue(r.data, unique) === value,
      )
    );
  }

  create(
    kind: Kind,
    status: string,
    data: Record<string, unknown>,
    unique: string | undefined,
  ): Promise<ContentRecord> {
    if (this.taken(kind, unique, data)) return Promise.reject(new UniqueTakenError());
    const now = new Date().toISOString();
    const record: ContentRecord = {
      id: randomUUID(),
      kind,
      status,
      data,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(record.id, record);
    return Promise.resolve(record);
  }

  update(
    kind: Kind,
    id: string,
    change: { status?: string; data?: Record<string, unknown> },
    unique: string | undefined,
  ): Promise<ContentRecord | null> {
    const row = this.rows.get(id);
    if (!row || row.kind !== kind) return Promise.resolve(null);
    if (change.data && this.taken(kind, unique, change.data, id)) {
      return Promise.reject(new UniqueTakenError());
    }
    if (change.data) row.data = change.data;
    if (change.status) row.status = change.status;
    row.updatedAt = new Date().toISOString();
    return Promise.resolve(row);
  }

  remove(kind: Kind, id: string): Promise<boolean> {
    const row = this.rows.get(id);
    if (!row || row.kind !== kind) return Promise.resolve(false);
    this.rows.delete(id);
    return Promise.resolve(true);
  }
}

interface Row {
  id: string;
  kind: Kind;
  status: string;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

const fromRow = (r: Row): ContentRecord => ({
  id: r.id,
  kind: r.kind,
  status: r.status,
  data: r.data,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Reads and writes `content_records` through Supabase's REST interface with the service role key. */
export class SupabaseContentRepository implements ContentRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  private call(query: string, init: RequestInit = {}): Promise<Response> {
    return fetch(`${this.url.replace(/\/$/, '')}/rest/v1/content_records${query}`, {
      ...init,
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      signal: AbortSignal.timeout(10_000),
    });
  }

  private async rows(res: Response): Promise<ContentRecord[]> {
    if (res.status === 409) throw new UniqueTakenError();
    if (!res.ok) throw new Error(`Supabase request failed with status ${res.status}`);
    return ((await res.json()) as Row[]).map(fromRow);
  }

  async list(kind: Kind, limit: number, statuses?: readonly string[]): Promise<ContentRecord[]> {
    const filter = statuses
      ? `&status=in.(${statuses.map((s) => encodeURIComponent(s)).join(',')})`
      : '';
    return this.rows(
      await this.call(`?kind=eq.${kind}${filter}&order=created_at.desc&limit=${limit}`),
    );
  }

  async get(kind: Kind, id: string): Promise<ContentRecord | null> {
    const [row] = await this.rows(
      await this.call(`?kind=eq.${kind}&id=eq.${encodeURIComponent(id)}`),
    );
    return row ?? null;
  }

  async create(
    kind: Kind,
    status: string,
    data: Record<string, unknown>,
    unique: string | undefined,
  ): Promise<ContentRecord> {
    const [row] = await this.rows(
      await this.call('', {
        method: 'POST',
        body: JSON.stringify({ kind, status, data, slug: uniqueValue(data, unique) }),
      }),
    );
    if (!row) throw new Error('Supabase returned no row');
    return row;
  }

  async update(
    kind: Kind,
    id: string,
    change: { status?: string; data?: Record<string, unknown> },
    unique: string | undefined,
  ): Promise<ContentRecord | null> {
    const body: Record<string, unknown> = {};
    if (change.status) body.status = change.status;
    if (change.data) {
      body.data = change.data;
      body.slug = uniqueValue(change.data, unique);
    }
    const [row] = await this.rows(
      await this.call(`?kind=eq.${kind}&id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    );
    return row ?? null;
  }

  async remove(kind: Kind, id: string): Promise<boolean> {
    return (
      (
        await this.rows(
          await this.call(`?kind=eq.${kind}&id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }),
        )
      ).length > 0
    );
  }
}
