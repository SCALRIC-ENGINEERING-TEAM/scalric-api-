-- 0009 Which service page a contact message came from, and whether the visitor asked to talk or
-- for a written proposal. Both are optional: older messages and the main contact form have neither.

alter table contact_messages
  add column service text check (service is null or service ~ '^[a-z0-9-]{1,60}$'),
  add column intent  text check (intent is null or intent in ('talk', 'proposal'));

create index contact_messages_service_idx on contact_messages (service, created_at desc)
  where service is not null;
