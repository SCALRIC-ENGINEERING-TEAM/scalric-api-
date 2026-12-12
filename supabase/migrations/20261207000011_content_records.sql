-- 0011 One table for admin-managed content that shares a shape: events, partners, redirects,
-- campaigns, posts, job applications, admin users and the audit log. Each kind is validated in
-- the API before it is stored. Row-level security is on with no policies: only the API, with the
-- service role, reads or writes.

create table content_records (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('event', 'partner', 'redirect', 'campaign', 'post',
                                            'application', 'admin_user', 'audit')),
  slug        text check (slug is null or char_length(slug) between 1 and 200),
  status      text not null check (char_length(status) between 1 and 30),
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index content_records_kind_slug_idx on content_records (kind, slug) where slug is not null;
create index content_records_list_idx on content_records (kind, status, created_at desc);

create trigger content_records_updated_at before update on content_records
  for each row execute function set_updated_at();

alter table content_records enable row level security;
