-- 0007 Book a demo. Written only by scalric-api with the service role. Row-level security is on
-- with no policies, so the browser can never read or write it. Keep for up to 24 months after
-- the last conversation (privacy policy), then delete.

create table demo_requests (
  id              uuid primary key,
  token_hash      text not null check (char_length(token_hash) = 64),
  name            text not null check (char_length(name) between 2 and 120),
  email           text not null check (char_length(email) <= 254 and email = lower(email)
                                       and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  free_email      boolean not null default false,
  company         text not null check (char_length(company) between 2 and 120),
  industry        text not null check (industry in ('healthcare-medical', 'education-training',
                    'sports-fitness', 'travel-tourism', 'home-property', 'restaurants-food', 'other')),
  location        text not null check (location in ('us', 'uk', 'au', 'in', 'other')),
  phone           text check (char_length(phone) <= 30),
  newsletter      boolean not null default false,
  country         text not null references countries (code),
  source          text not null check (char_length(source) <= 60),
  campaign        text check (char_length(campaign) <= 60),
  utm             jsonb,
  click_ids       jsonb,
  notice_at       timestamptz not null,                -- when the privacy line was shown and accepted
  cookie_consent  jsonb,
  slot_at         timestamptz,
  role            text,
  locations       text,
  tools           text check (char_length(tools) <= 200),
  notes           text check (char_length(notes) <= 1000),
  status          text not null default 'new'
                  check (status in ('new', 'time_requested', 'confirmed', 'attended', 'no_show', 'cancelled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Two people can never hold the same time. Cancelling frees it.
create unique index demo_requests_slot_key on demo_requests (slot_at)
  where slot_at is not null and status <> 'cancelled';
create index demo_requests_email_idx on demo_requests (email);
create index demo_requests_inbox_idx on demo_requests (status, created_at desc);

create trigger demo_requests_updated_at before update on demo_requests
  for each row execute function set_updated_at();

alter table demo_requests enable row level security;
