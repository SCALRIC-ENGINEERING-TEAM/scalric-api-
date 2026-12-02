-- 0002 Catalogue: countries, industries, verticals, products, services
-- These structured entities feed menus, cards, hubs and sitemaps.

create table countries (
  code            text primary key check (code ~ '^[a-z]{2}$'),     -- us, uk, au, ae
  locale          text not null,                                    -- en-US, en-GB, en-AU, en-IN
  hreflang        text not null,                                    -- en-us, en-gb, en-au
  currency        char(3) not null,                                 -- USD, GBP, AUD
  path_prefix     text not null default '',                         -- '' for US, '/uk', '/au'
  phone           text,
  address         text,
  compliance      jsonb not null default '[]'::jsonb,               -- [{"label":"HIPAA","url":"..."}]
  is_default      boolean not null default false,
  is_live         boolean not null default false,
  created_at      timestamptz not null default now()
);
-- Exactly one default country (US) -> x-default.
create unique index countries_one_default on countries (is_default) where is_default;

create table industries (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null,
  short_name      text not null,
  summary         text not null,
  icon            text,
  accent          text,
  sort_order      smallint not null default 0,
  status          content_status not null default 'draft',
  version         integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table verticals (
  id              uuid primary key default gen_random_uuid(),
  industry_id     uuid not null references industries (id),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null,
  summary         text not null,
  sort_order      smallint not null default 0,
  status          content_status not null default 'draft',
  version         integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (industry_id, slug)
);
create index verticals_industry_idx on verticals (industry_id, sort_order);

create table products (
  id              uuid primary key default gen_random_uuid(),
  industry_id     uuid not null references industries (id),
  slug            text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null,
  kind            product_kind not null,
  summary         text not null check (char_length(summary) <= 120),  -- "max 12 words" card line
  icon            text,
  is_flagship     boolean not null default false,
  launch_wave     smallint not null default 2 check (launch_wave in (1, 2)),
  availability    text not null default 'early_access'
                    check (availability in ('live', 'early_access', 'planned')),
  sort_order      smallint not null default 0,
  status          content_status not null default 'draft',
  version         integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (industry_id, slug)
);
-- Mega-menu query: one industry, grouped by kind, in order.
create index products_menu_idx on products (industry_id, kind, sort_order) where status = 'published';
create index products_flagship_idx on products (is_flagship) where is_flagship and status = 'published';

-- Many-to-many: which verticals a product is a genuine fit for
-- (rule: a vertical needs at least 2 fitting products).
create table vertical_products (
  vertical_id     uuid not null references verticals (id),
  product_id      uuid not null references products (id),
  primary key (vertical_id, product_id)
);
create index vertical_products_product_idx on vertical_products (product_id);

create table services (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name            text not null,
  group_name      text not null check (group_name in ('build', 'advise_run')),
  summary         text not null,
  icon            text,
  sort_order      smallint not null default 0,
  status          content_status not null default 'draft',
  version         integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- updated_at + version triggers, and no hard deletes, on every editable table
do $$
declare t text;
begin
  foreach t in array array['industries', 'verticals', 'products', 'services'] loop
    execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
    execute format('create trigger %I_version before update on %I for each row execute function bump_version()', t, t);
    execute format('create trigger %I_nodelete before delete on %I for each row execute function prevent_hard_delete()', t, t);
  end loop;
end $$;
