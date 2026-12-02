<div align="center">

### scalric-api

**Backend API and content database for Scalric.**
The single source of truth for pages, products, posts, jobs, leads, redirects, authentication and webhooks.

![NestJS](https://img.shields.io/badge/NestJS_12-ESM-E0234E?logo=nestjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-database-3FCF8E?logo=supabase&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-queues-DC382D?logo=redis&logoColor=white)
![OpenAPI](https://img.shields.io/badge/OpenAPI-contract-6BA539?logo=openapiinitiative&logoColor=white)
![Status](https://img.shields.io/badge/status-foundations-orange)
![License](https://img.shields.io/badge/license-proprietary-red)

`api` · `rest` · `openapi` · `nestjs` · `postgresql` · `supabase` · `row-level-security` · `seo` · `multi-region`

</div>

---

## Table of contents

- [About](#about)
- [Status](#status)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database](#database)
- [API design](#api-design)
- [Roles and access](#roles-and-access)
- [Project structure](#project-structure)
- [Branches and releases](#branches-and-releases)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## About

`scalric-api` stores all website content in one database and serves it over a versioned REST API. The public website (`scalric-web`) only **reads** published data. The admin app (`scalric-admin`) and the internal tool (Scalric One) **write** through the same API, using the same validation, so there is never a second copy of content to reconcile.

Because content lives here as data, adding a product, an industry or a country is a data entry, not a code change.

## Status

| Area                                                                                         | State                 |
| -------------------------------------------------------------------------------------------- | --------------------- |
| Project setup: NestJS 12, strict TypeScript, ESLint, Prettier, Vitest, Dockerfile            | Done                  |
| Boots with health check, security headers, rate limiting, input validation, one error format | Done                  |
| Environment validated at start-up; OpenAPI docs in development                               | Done                  |
| 21 feature modules registered as empty scaffolds                                             | Done                  |
| Database foundations (enums, catalogue, countries)                                           | Drafted as migrations |
| Remaining tables, row-level security, publish checks                                         | Next                  |
| Endpoints and business logic                                                                 | Next                  |

The migrations in `supabase/migrations/` have not yet been applied to a live Supabase project. Apply and test them locally first.

## Architecture

```text
scalric-web   ── reads published data ───▶ ┐
scalric-admin ── writes (service account) ─▶ │  scalric-api  ──▶ Supabase PostgreSQL
Scalric One   ── writes (service account) ─▶ ┘       │
                                                      └──▶ Redis queues ──▶ email, webhooks, revalidation
```

- Every write goes through one set of validation rules, whoever sends it.
- When something is published, the API sends a signed webhook so `scalric-web` refreshes only the affected pages.
- Visitors and ad clicks never touch the admin.

## Tech stack

| Area           | Choice                                                                      |
| -------------- | --------------------------------------------------------------------------- |
| Runtime        | Node.js 22 LTS                                                              |
| Framework      | NestJS 12 (ESM), TypeScript 6 (strict), Vitest for tests                    |
| Database       | PostgreSQL on Supabase, versioned SQL migrations                            |
| Cache / queues | Redis with BullMQ                                                           |
| API style      | REST, versioned under `/v1/`, described by an OpenAPI schema                |
| Auth           | Admins: email login with MFA. Systems: API keys or OAuth client credentials |
| Storage        | S3-compatible object storage with a CDN                                     |
| Search         | PostgreSQL full-text first; Meilisearch or Algolia if needed                |
| Email          | Postmark or Resend                                                          |
| Spam control   | Cloudflare Turnstile on public forms                                        |

## Getting started

### Prerequisites

- **Node.js 22** or newer (pinned in `.nvmrc`)
- **Docker** and the **Supabase CLI** (for a local database)
- **Git**

### Run the API

```bash
nvm use                       # Node 22, pinned in .nvmrc
npm ci                        # install exact locked dependencies
cp .env.example .env.local    # then fill in values (never commit it)
npm run start:dev             # http://localhost:4000/v1/health
```

On Windows PowerShell, use `Copy-Item .env.example .env.local`. The first compile can take about a minute; later starts are fast. The server reads `.env.local` automatically.

With the server running (outside production), the interactive API docs are at `/v1/docs` and the OpenAPI schema at `/v1/docs-json`.

### Run the database locally

```bash
supabase start                # local PostgreSQL through the Supabase CLI
supabase db reset             # apply every migration from scratch
```

### Scripts

| Command                | Description                                                           |
| ---------------------- | --------------------------------------------------------------------- |
| `npm run start:dev`    | Compile and run with automatic restart                                |
| `npm run build`        | Compile to `dist/`                                                    |
| `npm start`            | Run the compiled build                                                |
| `npm test`             | Run the tests                                                         |
| `npm run lint`         | ESLint. Must report zero problems                                     |
| `npm run typecheck`    | TypeScript check, no output                                           |
| `npm run format:check` | Check formatting (`npm run format` fixes it)                          |
| `npm run validate`     | Lint, typecheck, format check, tests and build. Run before every push |

### Docker

A multi-stage `Dockerfile` builds a small production image that runs as a non-root user: `docker build -t scalric-api .`

## Environment variables

Documented in [`.env.example`](.env.example). Only that file is committed. Real values live in your host's secret manager.

| Variable                                  | Purpose                                                    |
| ----------------------------------------- | ---------------------------------------------------------- |
| `PORT`, `NODE_ENV`                        | Server port and environment                                |
| `DATABASE_URL`                            | PostgreSQL connection string                               |
| `SUPABASE_URL`                            | Supabase project URL                                       |
| `SUPABASE_ANON_KEY`                       | Public key (read access limited by row-level security)     |
| `SUPABASE_SERVICE_ROLE_KEY`               | **Server only.** Bypasses row-level security. Never expose |
| `REDIS_URL`                               | Queue and cache connection                                 |
| `WEB_REVALIDATE_URL`                      | Where `scalric-web` receives revalidation webhooks         |
| `WEBHOOK_SIGNING_SECRET`                  | Signs outgoing webhooks                                    |
| `TURNSTILE_SECRET_KEY`                    | Verifies spam-protection tokens                            |
| `META_CAPI_ACCESS_TOKEN`, `META_PIXEL_ID` | Server-side ad conversion events                           |
| `SENTRY_DSN`                              | Error monitoring                                           |

## Database

Migrations are plain SQL in [`supabase/migrations/`](supabase/migrations), applied in filename order.

| Migration                          | What it does                                                       |
| ---------------------------------- | ------------------------------------------------------------------ |
| `…000001_extensions_and_enums.sql` | Extensions, status and type enums, shared trigger functions        |
| `…000002_catalog.sql`              | Countries, industries, business types, products, services, indexes |
| `…000003_seed_countries.sql`       | Seeds the US (default), UK, Australia and India                    |

Full detail, including the rules the schema enforces, is in [docs/DATABASE.md](docs/DATABASE.md).

## API design

- **Versioned.** All routes live under `/v1/`. A breaking change needs `/v2/`, and the old version stays live until clients move.
- **Typed clients.** The OpenAPI schema generates the `@scalric/api-client` package used by the website and admin, so API types are never hand-written.
- **Public reads** are cached and read-only. **Public forms** have spam protection and rate limits.
- **Pagination.** List endpoints use keyset pagination with a bounded page size, never unbounded offsets.
- **Conflicts.** Updates carry the record's version number; a stale save is rejected, not overwritten.
- **Provenance.** Posts and jobs record whether they were created in the admin or in Scalric One, and by whom.

Example endpoints (planned): `GET /v1/public/pages/{country}/{slug}`, `GET /v1/public/posts`, `POST /v1/public/leads`, `POST /v1/posts/{id}/publish`.

## Roles and access

| Role      | Can do                                         |
| --------- | ---------------------------------------------- |
| Author    | Create and edit own drafts, submit for review  |
| Editor    | Edit any post or page, fix SEO fields, approve |
| Publisher | Publish, schedule, unpublish                   |
| HR        | Create, edit and close jobs; view applications |
| Marketing | Create ad landing pages and campaigns          |
| SEO       | Manage the keyword map, redirects and schema   |
| Admin     | Everything, plus users and keys                |

Other systems (such as Scalric One) use **service accounts** with narrow scopes. Keys can be rotated or revoked one at a time, and every call is logged with the account name.

## Project structure

```text
scalric-api/
├── src/
│   ├── main.ts               boot: security headers, /v1 prefix, validation, error format, docs
│   ├── app.module.ts         root module, rate limiting
│   ├── config/               environment validation (fails fast on bad config)
│   ├── common/
│   │   ├── filters/          one error shape for every failure
│   │   └── pagination/       keyset pagination query and response types
│   ├── health/               liveness check
│   └── modules/              one folder per concern (21), each an empty registered module:
│                             auth, users, roles, service-accounts, pages, products, industries,
│                             services, posts, authors, categories, jobs, applications, leads,
│                             forms, campaigns, redirects, countries, media, webhooks, audit
├── test/                     unit and contract tests
├── supabase/migrations/      versioned SQL (the data model)
├── docs/                     database and branching guides
├── Dockerfile                production image
└── eslint.config.mjs  tsconfig*.json  vitest.config.ts  nest-cli.json
```

## Branches and releases

| Branch        | Purpose                                | Environment     |
| ------------- | -------------------------------------- | --------------- |
| `main`        | Production. Always releasable          | Production      |
| `staging`     | Pre-production testing and sign-off    | Staging         |
| `development` | Integration of finished work           | Development     |
| `kaif-dev`    | Personal working branch                | Preview         |
| `version/3`   | Long-lived line for version 3 releases | None by default |

Work flows `kaif-dev → development → staging → main`. See [docs/BRANCHING.md](docs/BRANCHING.md).

## Documentation

| Document                               | What it covers                                   |
| -------------------------------------- | ------------------------------------------------ |
| [docs/DATABASE.md](docs/DATABASE.md)   | Data model, rules, indexing and migration policy |
| [docs/BRANCHING.md](docs/BRANCHING.md) | Branch model, promotion and hotfixes             |
| [CONTRIBUTING.md](CONTRIBUTING.md)     | How to work on this repository                   |
| [SECURITY.md](SECURITY.md)             | How to report a vulnerability                    |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. In short: work on your personal branch, follow Conventional Commits, never edit a merged migration, and open a pull request into `development`.

## Security

Do not open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md) for private reporting.

## License

Copyright © 2026 Scalric. All rights reserved. Proprietary software: see [LICENSE](LICENSE).
