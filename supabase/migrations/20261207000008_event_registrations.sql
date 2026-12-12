-- 0008 Event registrations. Written only by scalric-api with the service role. Row-level security
-- is on with no policies, so the browser can never read or write it. Keep for up to 24 months
-- after the event (privacy policy), then delete. event_slug will reference an events table once
-- the admin manages events.

create table event_registrations (
  id              uuid primary key default gen_random_uuid(),
  event_slug      text not null check (event_slug ~ '^[a-z0-9-]{1,80}$'),
  first_name      text not null check (char_length(first_name) between 1 and 80),
  last_name       text not null check (char_length(last_name) between 1 and 80),
  email           text not null check (char_length(email) <= 254 and email = lower(email)
                                       and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company         text not null check (char_length(company) between 2 and 120),
  industry        text not null check (industry in ('healthcare-medical', 'education-training',
                    'sports-fitness', 'travel-tourism', 'home-property', 'restaurants-food', 'other')),
  country         text not null references countries (code),
  marketing       boolean not null default false,      -- separate, unticked consent for other emails
  source          text not null check (char_length(source) <= 60),
  utm             jsonb,
  notice_at       timestamptz not null,                -- when the privacy line was shown and accepted
  cookie_consent  jsonb,
  status          text not null default 'registered'
                  check (status in ('registered', 'attended', 'no_show', 'cancelled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- One registration per person per event. A repeat is ignored, not duplicated.
create unique index event_registrations_event_email_key on event_registrations (event_slug, email);
create index event_registrations_inbox_idx on event_registrations (event_slug, created_at desc);

create trigger event_registrations_updated_at before update on event_registrations
  for each row execute function set_updated_at();

alter table event_registrations enable row level security;
