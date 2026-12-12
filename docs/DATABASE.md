# Database guide

The whole website is stored as data. Every page is a record with a type, a country, content blocks and SEO fields, so adding a product or a country is data entry, not code.

## Migrations

- Plain SQL in `supabase/migrations/`, named `YYYYMMDDHHMMSS_description.sql`, applied in order.
- **Append-only.** Never edit a migration that has been merged. Add a new one that changes the result.
- Each migration does one thing and can be read on its own.
- Test with `supabase db reset` (applies everything from scratch) before opening a pull request.

## What exists today

| Object                                      | Notes                                                                                                                                                               |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extensions: `pg_trgm`, `unaccent`, `citext` | Fuzzy search, accent-insensitive search, case-insensitive text                                                                                                      |
| Enums                                       | `content_status`, `page_type`, `product_kind`, `post_type`, `job_type`, `lead_type`, `ad_channel`, `redirect_type`, `created_via`, `app_role`, `application_status` |
| `countries`                                 | `us` (default), `uk`, `au`, `in`. Locale, hreflang, currency, path prefix, compliance                                                                               |
| `industries`, `verticals`                   | 6 industries, 18 business types                                                                                                                                     |
| `products`, `vertical_products`             | 48 products, each SaaS or AI-native, linked to the business types they fit                                                                                          |
| `demo_requests`                             | Book a demo: who asked, source and campaign, the time requested. API access only                                                                                    |
| `contact_messages`                          | Contact form messages, with the service page and intent (talk or proposal) for service enquiries. API access only                                                   |
| `jobs`                                      | Open roles with status (draft, open, closed), salary only when publishable, and the date they expire. API access only                                               |
| `content_records`                           | One table for events, partners, redirects, campaigns, posts, job applications, admin users and the audit log. Each kind is validated in the API. API access only    |
| `services`                                  | Build and advise-and-run service lines                                                                                                                              |
| Trigger functions                           | `set_updated_at`, `bump_version` (optimistic locking), `prevent_hard_delete`                                                                                        |

## Rules the schema enforces

1. **Status values:** `draft`, `in_review`, `approved`, `scheduled`, `published`, `unpublished`, `archived`.
2. **No hard deletes.** A delete trigger blocks removal. Archive or unpublish instead; unpublishing creates a redirect or a 410 entry first.
3. **Optimistic locking.** Every editable table has a `version`. An update must carry the version it read; a stale save fails.
4. **Slugs** are lowercase, hyphen-separated and validated by a check constraint.
5. **One default country** (the US), enforced by a unique partial index. It drives `x-default`.
6. **Card text limit.** Product summaries are 120 characters or fewer.

## Indexing and query policy

- Index every foreign key and every column used to filter or sort.
- Use **partial indexes** for hot, narrow queries (for example the published product menu).
- List endpoints use **keyset pagination** on an indexed pair such as `(published_at desc, id desc)`, with a bounded page size. No unbounded offset scans.
- Full-text search uses generated `tsvector` columns with GIN indexes.
- Check slow queries with `EXPLAIN (ANALYZE, BUFFERS)` before merging anything that adds a new list or search.

## Still to add

Pages and blocks, page translations (hreflang links), FAQs, posts, authors and categories, jobs and applications, leads, campaigns, redirects, media, keyword map, users and roles, service accounts, audit log, and webhook events. Also:

- Row-level security on every table (public clients read published rows only).
- Publish-gate checks: a page or post cannot be published while a required SEO field is empty, and `(country, slug)` and `(country, primary_keyword)` stay unique.
- Personal data (leads, applications): encrypted at rest, retention rules, regional storage.

## Local development

```bash
supabase start        # local database
supabase db reset     # drop and re-apply every migration
```
