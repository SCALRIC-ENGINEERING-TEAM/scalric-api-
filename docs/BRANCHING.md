# Branching and release flow

How code moves from a developer's laptop to production.

## Branches

| Branch        | Role                                             | Environment           | Protected |
| ------------- | ------------------------------------------------ | --------------------- | --------- |
| `main`        | **Production.** Always releasable                | Production            | Yes       |
| `staging`     | Pre-production testing and sign-off              | Staging               | Yes       |
| `development` | Integration of finished work                     | Development / preview | Yes       |
| `kaif-dev`    | Personal working branch                          | Preview               | No        |
| `version/3`   | Long-lived line for version 3 releases and fixes | None by default       | Yes       |

## Promotion path

```text
kaif-dev ──PR──▶ development ──PR──▶ staging ──PR──▶ main
```

- Work happens on `kaif-dev` (or a short-lived topic branch cut from `development`).
- Each arrow is a reviewed pull request.
- Never commit directly to `development`, `staging` or `main`.
- Merge `development` into `staging` only when the work is ready to be tested as a release.
- Merge `staging` into `main` only after sign-off, then tag the release.

## Version branch

`version/3` is cut from `main` when version 3 is released. It receives fixes that must ship against version 3 only. When a fix also applies to current work, cherry-pick it into `development`.

## Hotfixes

1. Branch from `main` as `hotfix/<short-name>`.
2. Open a pull request into `main` and release.
3. Merge `main` back into `staging` and `development` so they do not drift.

## Naming

| Kind            | Pattern                     | Example                |
| --------------- | --------------------------- | ---------------------- |
| Personal branch | `<name>-dev`                | `kaif-dev`             |
| Topic branch    | `feat/…`, `fix/…`, `docs/…` | `feat/posts-module`    |
| Hotfix          | `hotfix/<short-name>`       | `hotfix/session-check` |
| Version line    | `version/<major>`           | `version/3`            |
| Release tag     | `v<major>.<minor>.<patch>`  | `v3.1.0`               |

## Recommended protection rules

Apply to `main`, `staging`, `development` and `version/3` (GitHub: Settings → Rules → Rulesets):

- Require a pull request with at least one approval
- Block force pushes and branch deletion
- Require linear history and allow squash merges only
- Automatically delete merged topic branches
