-- 0004 Leads: newsletter sign-ups and (later) demo, trial, contact and partner requests.
-- Written only by scalric-api with the service role. Row-level security is on with no
-- policies, so the browser can never read or write this table directly.

create table leads (
  id              uuid primary key default gen_random_uuid(),
  type            lead_type not null,
  email           text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name            text,
  country         text not null references countries (code),
  source          text not null,                       -- where it came from, e.g. footer-newsletter
  consent         boolean not null default false,      -- agreed to be contacted
  consent_at      timestamptz,
  cookie_consent  jsonb,                               -- the cookie choice at the time
  status          text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- One row per person per kind of request. A repeat sign-up is ignored, not duplicated.
create unique index leads_email_type_key on leads (email, type);
create index leads_created_idx on leads (created_at desc);

alter table leads enable row level security;
