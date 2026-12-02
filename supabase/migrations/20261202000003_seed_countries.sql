-- 0003 Seed the countries the site serves.
-- US is the default (served at the root and used for x-default). /ae/ is added later with its own pass.
-- is_live stays false until a country's pages, keywords and legal wording are approved.
-- Phone numbers are NULL on purpose: real numbers per country are still to be supplied.

insert into countries (code, locale, hreflang, currency, path_prefix, phone, compliance, is_default, is_live) values
  ('us', 'en-US', 'en-us', 'USD', '',    null, '[{"label":"HIPAA"}]',                 true,  false),
  ('uk', 'en-GB', 'en-gb', 'GBP', '/uk', null, '[{"label":"UK GDPR"}]',               false, false),
  ('au', 'en-AU', 'en-au', 'AUD', '/au', null, '[{"label":"Privacy Act 1988"}]',      false, false),
  ('in', 'en-IN', 'en-in', 'INR', '/in', null, '[{"label":"DPDP Act 2023"}]',         false, false)
on conflict (code) do update set
  locale = excluded.locale,
  hreflang = excluded.hreflang,
  currency = excluded.currency,
  path_prefix = excluded.path_prefix,
  compliance = excluded.compliance;
