import { randomUUID } from 'node:crypto';
import type { JobInput, JobRecord, JobUpdate } from './jobs.schema.js';

export const JOBS_REPOSITORY = Symbol('JOBS_REPOSITORY');

export class SlugTakenError extends Error {}

export interface JobsRepository {
  list(): Promise<JobRecord[]>;
  create(job: JobInput): Promise<JobRecord>;
  /** Null when no role has this id. */
  update(id: string, change: JobUpdate): Promise<JobRecord | null>;
  /** Open roles that have not passed their closing date. */
  listOpen(todayIso: string): Promise<JobRecord[]>;
}

const day = () => new Date().toISOString().slice(0, 10);

/** For local development and tests only: everything is lost on restart. */
export class MemoryJobsRepository implements JobsRepository {
  readonly rows = new Map<string, JobRecord>();

  list(): Promise<JobRecord[]> {
    return Promise.resolve(
      [...this.rows.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    );
  }

  create(job: JobInput): Promise<JobRecord> {
    if ([...this.rows.values()].some((r) => r.slug === job.slug)) {
      return Promise.reject(new SlugTakenError());
    }
    const record: JobRecord = {
      ...job,
      salary: job.salary ?? null,
      id: randomUUID(),
      status: 'draft',
      datePosted: null,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(record.id, record);
    return Promise.resolve(record);
  }

  update(id: string, change: JobUpdate): Promise<JobRecord | null> {
    const row = this.rows.get(id);
    if (!row) return Promise.resolve(null);
    if (change.slug && [...this.rows.values()].some((r) => r.id !== id && r.slug === change.slug)) {
      return Promise.reject(new SlugTakenError());
    }
    const { salary, ...rest } = change;
    Object.assign(row, rest);
    if (salary !== undefined) row.salary = salary ?? null;
    if (change.status === 'open' && !row.datePosted) row.datePosted = day();
    row.updatedAt = new Date().toISOString();
    return Promise.resolve(row);
  }

  listOpen(todayIso: string): Promise<JobRecord[]> {
    return Promise.resolve(
      [...this.rows.values()].filter((r) => r.status === 'open' && r.validThrough >= todayIso),
    );
  }
}

interface JobRow {
  id: string;
  slug: string;
  title: string;
  team: string;
  location: string;
  location_country: JobRecord['locationCountry'];
  type: JobRecord['type'];
  remote: JobRecord['remote'];
  salary: JobRecord['salary'];
  summary: string;
  responsibilities: string[];
  requirements: string[];
  nice_to_have: string[];
  benefits: string[];
  countries: JobRecord['countries'];
  valid_through: string;
  status: JobRecord['status'];
  date_posted: string | null;
  updated_at: string;
}

const COLUMNS =
  'id,slug,title,team,location,location_country,type,remote,salary,summary,responsibilities,requirements,nice_to_have,benefits,countries,valid_through,status,date_posted,updated_at';

const fromRow = (r: JobRow): JobRecord => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  team: r.team,
  location: r.location,
  locationCountry: r.location_country,
  type: r.type,
  remote: r.remote,
  salary: r.salary,
  summary: r.summary,
  responsibilities: r.responsibilities,
  requirements: r.requirements,
  niceToHave: r.nice_to_have,
  benefits: r.benefits,
  countries: r.countries,
  validThrough: r.valid_through,
  status: r.status,
  datePosted: r.date_posted,
  updatedAt: r.updated_at,
});

const toColumns = (j: JobUpdate): Record<string, unknown> => ({
  ...(j.slug !== undefined && { slug: j.slug }),
  ...(j.title !== undefined && { title: j.title }),
  ...(j.team !== undefined && { team: j.team }),
  ...(j.location !== undefined && { location: j.location }),
  ...(j.locationCountry !== undefined && { location_country: j.locationCountry }),
  ...(j.type !== undefined && { type: j.type }),
  ...(j.remote !== undefined && { remote: j.remote }),
  ...(j.salary !== undefined && { salary: j.salary ?? null }),
  ...(j.summary !== undefined && { summary: j.summary }),
  ...(j.responsibilities !== undefined && { responsibilities: j.responsibilities }),
  ...(j.requirements !== undefined && { requirements: j.requirements }),
  ...(j.niceToHave !== undefined && { nice_to_have: j.niceToHave }),
  ...(j.benefits !== undefined && { benefits: j.benefits }),
  ...(j.countries !== undefined && { countries: j.countries }),
  ...(j.validThrough !== undefined && { valid_through: j.validThrough }),
  ...(j.status !== undefined && { status: j.status }),
});

/** Reads and writes the `jobs` table through Supabase's REST interface with the service role key. */
export class SupabaseJobsRepository implements JobsRepository {
  constructor(
    private readonly url: string,
    private readonly serviceKey: string,
  ) {}

  private async call(query: string, init: RequestInit = {}): Promise<Response> {
    return fetch(`${this.url.replace(/\/$/, '')}/rest/v1/jobs${query}`, {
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

  private async rows(res: Response): Promise<JobRecord[]> {
    // 409: the unique index on slug.
    if (res.status === 409) throw new SlugTakenError();
    if (!res.ok) throw new Error(`Supabase request failed with status ${res.status}`);
    return ((await res.json()) as JobRow[]).map(fromRow);
  }

  async list(): Promise<JobRecord[]> {
    return this.rows(await this.call(`?select=${COLUMNS}&order=updated_at.desc`));
  }

  async create(job: JobInput): Promise<JobRecord> {
    const [row] = await this.rows(
      await this.call('', { method: 'POST', body: JSON.stringify(toColumns(job)) }),
    );
    if (!row) throw new Error('Supabase returned no row');
    return row;
  }

  async update(id: string, change: JobUpdate): Promise<JobRecord | null> {
    const body: Record<string, unknown> = toColumns(change);
    if (change.status === 'open') {
      // Keep the first date a role was published.
      const [current] = await this.rows(
        await this.call(`?id=eq.${encodeURIComponent(id)}&select=${COLUMNS}`),
      );
      if (current && !current.datePosted) body.date_posted = day();
    }
    const [row] = await this.rows(
      await this.call(`?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    );
    return row ?? null;
  }

  async listOpen(todayIso: string): Promise<JobRecord[]> {
    return this.rows(
      await this.call(
        `?select=${COLUMNS}&status=eq.open&valid_through=gte.${encodeURIComponent(todayIso)}&order=date_posted.desc`,
      ),
    );
  }
}
