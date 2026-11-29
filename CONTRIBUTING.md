# Contributing to Next.js + PostgreSQL

Thanks for helping improve `syncbay-template-nextjs-postgres`. This guide covers the local setup, the test
suites, the commit style and what a pull request needs.

- **Questions:** ask in [Discussions Q&A](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/discussions/categories/q-a).
- **Bugs and ideas:** [open an issue](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/issues/new/choose). Issues labelled
  [good first issue](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/labels/good%20first%20issue) are small and well described.
- **Security problems:** never in public. See [SECURITY.md](SECURITY.md).
- Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

Before you start on a larger change, open an issue or a discussion first, so that we can agree on the
approach. Templates stay small on purpose.

## Development setup

### With Docker

```bash
docker compose up
```

Open <http://localhost:3000>. Migrations run when the app starts. The README's
[Quick start](README.md#quick-start) lists the demo data, logins and host ports.

### Without Docker

Requirements: Node.js 22.12+ and a PostgreSQL 16 database.

```sh
cp .env.example .env            # set DATABASE_URL and AUTH_SECRET
npm ci
npx prisma migrate deploy       # or `npm run db:migrate` while changing the schema
npm run db:seed                 # optional demo user
npm run dev                     # http://localhost:3000
```

Production build without Docker: `npm run build && npm start` (`server.mjs` serves the build).

## Running the tests

```sh
npm run lint && npm run format:check && npm run typecheck
npm test                                    # Vitest: validation, rate limits, authorization, config
docker compose up -d --wait                 # then, against the running stack:
APP_PORT=3000 npm run test:e2e              # Playwright (Chromium)
```

The end-to-end suite covers health, security headers, sign up → create project → add task → move to done → filter → edit → delete, invalid sign-up, wrong password, another user opening your project (404), the signed-out redirect and dark mode. It also writes the screenshots in `docs/screenshots/`. CI (`.github/workflows/ci.yml`) runs all of this on every push and pull request.

CI (`.github/workflows/ci.yml`, job `ci`) runs these suites on every push and pull request, and `main`
only accepts changes that pass it.

## Conventions

- **Configuration comes only from environment variables.** Add every new variable to `.env.example`
  (with a comment), to the README's variable table and, if people set it when deploying, to
  `syncbay.json`. A missing required variable must stop the app at start-up with a clear message.
- **Migrations** run at start-up and must be idempotent.
- **Security:** validate every input, use parameterised queries, never log secrets, tokens or
  personal data, and keep the container non-root.
- **Footprint:** keep dependencies few, pinned to exact versions, with the lockfile committed. If you
  change the `Dockerfile` or dependencies, measure again as described in the README's "Measured
  footprint" section and update `docs/metrics.json`.
- **UI:** semantic HTML with labels and visible focus, AA contrast, usable from 360 px wide, and dark
  mode. The end-to-end suite refreshes `docs/screenshots/`; commit them when the UI changes.
- **Docs:** `docs/spec.md` describes the behaviour; update it together with the code. Add user-visible
  changes to `CHANGELOG.md` under `## [Unreleased]`.

## Commit style

Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
`type(optional scope): summary`, in the imperative mood and at most 72 characters, for example

```text
fix(security): no public demo login on Syncbay deploys
```

Types used in this repository: `feat`, `fix`, `docs`, `test`, `build`, `ci`, `chore`, `refactor` and
`perf`. Security fixes use `fix(security):`. Explain the reason for the change in the body. Mark a
breaking change with `!` after the type and a `BREAKING CHANGE:` footer.

## Pull request checklist

- [ ] `npm run lint && npm run format:check && npm run typecheck && npm test` pass.
- [ ] `npm run test:e2e` passes against `docker compose up` (UI or flow changes).
- [ ] Schema changes ship as a Prisma migration under `prisma/migrations/`.
- [ ] New or changed env vars are in `.env.example`, the README table and `syncbay.json` (if people set them).
- [ ] `docs/spec.md`, the README and `CHANGELOG.md` (`## [Unreleased]`) are up to date.
- [ ] No secrets, tokens or personal data in code, logs, fixtures or screenshots.
- [ ] One topic per pull request, with commits in the style above.

Draft pull requests are welcome if you want early feedback.

## Licence

By contributing, you agree that your contributions are licensed under the [MIT licence](LICENSE)
of this repository.
