# Security policy

Protecting our customers, visitors and data is a priority. Thank you for helping keep Scalric secure.

## Reporting a vulnerability

**Please do not open a public issue, pull request or discussion for security problems.**

Report privately through GitHub:

1. Go to the **Security** tab of this repository.
2. Choose **Report a vulnerability**.
3. Describe the issue.

A useful report includes:

- What the vulnerability is and where it is (endpoint, page or file)
- Step-by-step instructions to reproduce it
- The impact: what an attacker could do
- Any proof of concept, screenshots or logs
- Your name or handle if you would like credit

## What to expect

| Step                            | Target time                                  |
| ------------------------------- | -------------------------------------------- |
| Acknowledge your report         | Within 3 working days                        |
| Initial assessment              | Within 7 working days                        |
| Fix for confirmed high severity | As soon as possible, with updates every week |
| Public disclosure               | After a fix is released, agreed with you     |

## Scope

**In scope**

- The API: authentication, authorisation, input validation, rate limiting, signed webhooks, data exposure
- Row-level security and database migrations in this repository
- Exposed secrets or personal data (leads, applications)

**Out of scope**

- The public website and admin tools (they have their own repositories and policies)
- Third-party services we use (report those to the vendor)
- Social engineering, physical attacks, denial of service, automated scanner output without a working exploit

## Good-faith research

If you act in good faith, avoid privacy violations and service disruption, do not access or change data that is not yours, and give us reasonable time to fix the issue before telling anyone else, we will not take legal action against you.

## Our practices

- **Secrets** are never committed. Real values live in the hosting provider's secret manager; only `.env.example` (names, no values) is in the repository.
- **Access.** Every write is validated the same way regardless of source. Service accounts have narrow scopes, can be revoked one at a time, and every call is logged.
- **Database.** Row-level security is on for every table. Public clients can only read published records. The service role key is used only on the server.
- **Personal data** (leads, applications) is encrypted at rest, kept only as long as the retention period allows, and stored in the visitor's region.
- **Webhooks** are signed and retried with backoff.
- **Dependencies** are kept current and checked for known vulnerabilities (`npm audit`).

## Accidentally committed a secret?

Tell the repository owner straight away. The key must be **rotated**; deleting it from a later commit does not remove it from history.
