-- 0001 Extensions, enums and shared trigger functions
-- Every table in later migrations relies on these helpers.

create extension if not exists pg_trgm;      -- fuzzy / prefix search
create extension if not exists unaccent;     -- accent-insensitive search
create extension if not exists citext;       -- case-insensitive emails and slugs

create type content_status as enum
  ('draft', 'in_review', 'approved', 'scheduled', 'published', 'unpublished', 'archived');

create type page_type as enum
  ('home', 'product_index', 'product', 'industry_hub', 'vertical', 'service_index', 'service',
   'pricing', 'insights_home', 'partners', 'events', 'company', 'careers_index', 'contact',
   'city', 'legal', 'utility', 'ad_landing', 'generic');

create type product_kind   as enum ('saas', 'ai_native');
create type post_type      as enum ('blog', 'guide', 'compare', 'case_study', 'glossary', 'report', 'news');
create type job_type       as enum ('full_time', 'part_time', 'contract', 'internship');
create type lead_type      as enum ('demo', 'trial', 'contact', 'partner', 'newsletter');
create type ad_channel     as enum ('google', 'meta');
create type redirect_type  as enum ('301', '410');
create type created_via    as enum ('admin', 'scalric-one', 'import', 'system');
create type app_role       as enum ('author', 'editor', 'publisher', 'hr', 'marketing', 'seo', 'admin');
create type application_status as enum ('new', 'screening', 'interview', 'offer', 'hired', 'rejected', 'withdrawn');

-- Keeps updated_at honest without relying on every client to set it.
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Optimistic locking: a write must carry the version it read.
-- The API sends `version = <n>`; a stale save changes 0 rows and returns 409.
create or replace function bump_version() returns trigger
language plpgsql as $$
begin
  if new.version is distinct from old.version then
    raise exception 'stale_write: expected version %, got %', old.version, new.version
      using errcode = '40001';
  end if;
  new.version := old.version + 1;
  return new;
end $$;

-- "Records are never hard-deleted." Unpublish or archive instead.
create or replace function prevent_hard_delete() returns trigger
language plpgsql as $$
begin
  raise exception 'hard_delete_blocked: archive % instead of deleting', tg_table_name
    using errcode = '23001';
end $$;
