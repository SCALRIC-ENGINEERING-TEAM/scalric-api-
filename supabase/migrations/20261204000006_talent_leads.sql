-- 0006 Talent network: people who leave an email on the careers page. Stored as a lead of type
-- 'talent', behind the same row-level security. The website promises to keep it up to 12 months.
alter type lead_type add value if not exists 'talent';
