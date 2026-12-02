# scalric-api

Backend and single source of truth for all Scalric website content: pages, products, posts, jobs, leads, redirects, auth and integrations.

- **Stack:** Node.js 22 LTS, NestJS, TypeScript, PostgreSQL, Prisma (versioned migrations), Redis + BullMQ
- **API:** REST, versioned `/v1/`, OpenAPI schema → generates the private `@scalric/api-client` package
- **Deploys to:** containers (AWS ECS or Google Cloud Run), behind Cloudflare
- **Writers:** `scalric-admin` and Scalric One (via service accounts). The website only reads.

## Structure

```
src/
  modules/
    auth/ users/ roles/ service-accounts/
    pages/ products/ industries/ services/
    posts/ authors/ categories/
    jobs/ applications/
    leads/ forms/ campaigns/
    redirects/ countries/ media/
    webhooks/ audit/
  common/       guards, validation, errors, pagination
  jobs/         queue workers
prisma/         schema and migrations
test/           unit, integration, contract tests
openapi/        generated API schema
```

## Rules

- Status values: draft, in_review, approved, scheduled, published, unpublished, archived.
- Unique indexes on (country, slug) and (country, primary_keyword).
- Publish gate: title, meta description, H1, unique primary keyword, author (articles), canonical, image alt text, ≥ 3 internal links, valid schema.
- No hard deletes — unpublishing creates a 301 or 410 first. Every record keeps version history.
- Optimistic locking via record version; stale saves return a conflict.
- Signed webhooks: post.published, post.unpublished, job.published, job.closed, page.updated, redirect.changed, lead.created, application.created.
- Personal data encrypted at rest, regional storage (US, UK, AU, IN), retention rules. India region (for example Mumbai) is to be confirmed with the engineering lead and legal.

See `../Scalric_Website_Technical_Specification.pdf`.
