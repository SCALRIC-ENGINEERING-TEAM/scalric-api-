-- 0010 Open roles, managed from the admin and read by the careers pages.
-- Row-level security is on with no policies: only the API, with the service role, reads or writes.

create table jobs (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title             text not null check (char_length(title) between 3 and 120),
  team              text not null check (char_length(team) between 2 and 80),
  location          text not null check (char_length(location) between 2 and 120),
  location_country  text not null references countries (code),
  type              text not null check (type in ('Full time', 'Part time', 'Contract', 'Internship')),
  remote            text not null check (remote in ('On site', 'Hybrid', 'Remote')),
  salary            jsonb,
  summary           text not null check (char_length(summary) between 30 and 600),
  responsibilities  text[] not null default '{}',
  requirements      text[] not null default '{}',
  nice_to_have      text[] not null default '{}',
  benefits          text[] not null default '{}',
  countries         text[] not null check (cardinality(countries) > 0),
  valid_through     date not null,
  status            text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  date_posted       date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index jobs_public_idx on jobs (status, valid_through);

create trigger jobs_updated_at before update on jobs
  for each row execute function set_updated_at();

alter table jobs enable row level security;
