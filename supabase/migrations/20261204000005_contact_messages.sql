-- 0005 Messages from the website contact form. Written only by scalric-api with the service
-- role. Row-level security is on with no policies, so the browser can never read or write it.
-- Keep for up to 24 months after the last conversation (privacy policy), then delete.

create table contact_messages (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(name) between 2 and 120),
  email           text not null check (char_length(email) <= 254 and email = lower(email)
                                       and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  topic           text not null check (topic in ('products', 'services', 'support', 'partnership',
                                                 'media', 'security', 'careers', 'other')),
  message         text not null check (char_length(message) between 10 and 2000),
  country         text not null references countries (code),
  source          text not null check (char_length(source) <= 80),
  consent_at      timestamptz not null,
  cookie_consent  jsonb,
  status          text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index contact_messages_inbox_idx on contact_messages (status, created_at desc);

create trigger contact_messages_updated_at before update on contact_messages
  for each row execute function set_updated_at();

alter table contact_messages enable row level security;
