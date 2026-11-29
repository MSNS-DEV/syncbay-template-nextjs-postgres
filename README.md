# Next.js 16 & PostgreSQL — team task board

A production-ready task board on Next.js 16 Server Components and Server Actions, Auth.js and Prisma with PostgreSQL 16. Run it with one command, or deploy it in one click.

[![CI](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MSNS-DEV/syncbay-template-nextjs-postgres)](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/releases)
[![GitHub stars](https://img.shields.io/github/stars/MSNS-DEV/syncbay-template-nextjs-postgres?style=flat)](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/stargazers)
[![Discussions](https://img.shields.io/github/discussions/MSNS-DEV/syncbay-template-nextjs-postgres)](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/discussions)

![Home page in light mode](docs/screenshots/home-light.png)

[![Deploy to Syncbay](https://syncbay.app/button.svg)](https://syncbay.app/new?template=MSNS-DEV/syncbay-template-nextjs-postgres)

## Features

- **Accounts:** sign up, sign in and sign out with email and password (Auth.js v5 credentials provider, bcrypt cost 12, JWT sessions in an httpOnly, `SameSite=Lax` cookie).
- **Projects:** create, rename and delete. Deleting a project deletes its tasks.
- **Tasks:** title, description, status (to do / doing / done) and due date. Change status in one click, edit, delete, and filter by status. Overdue tasks are highlighted.
- **Optimistic UI:** status changes, new tasks and deletes show immediately (`useOptimistic`) and are confirmed by the Server Action.
- **Private by default:** every query carries the signed-in user's id in its `WHERE` clause. Another user's project URL answers 404.
- **Rate limits:** sliding windows for sign-in (5 / 15 min per IP + email, 20 / 15 min per email from any IP), sign-up (5 / hour per IP) and writes (120 / min per user).
- **Operations:** `GET /health`, one JSON log line per request, graceful shutdown on SIGTERM, migrations at start-up, optional demo data.
- **Security headers:** CSP with a per-request nonce, `frame-ancestors 'none'`, `nosniff`, strict referrer policy. Server Actions check the `Origin` header (CSRF) and every input is validated with zod.
- **UI:** accessible forms (labels, inline errors, focus rings), responsive from 360 px, dark mode that follows the OS with a toggle, and branding via `BRAND_*` variables.

| Task board                                | Dark                                          |
| ----------------------------------------- | --------------------------------------------- |
| ![Task board](docs/screenshots/board.png) | ![Home, dark](docs/screenshots/home-dark.png) |

## Quick start

```sh
docker compose up
```

Open <http://localhost:3000>. With the default `SEED_DEMO_DATA=true` you can sign in as **`demo@syncbay.app` / `demo-password`** (created only when the database has no users). Deploys on Syncbay default to `SEED_DEMO_DATA=false`, so a public instance never has a known login. Change the host port with `APP_PORT=8080 docker compose up`.

Migrations run automatically when the app container starts. `docker compose down -v` removes the database volume.

## Local development without Docker

Requirements: Node.js 22.12+ and a PostgreSQL 16 database.

```sh
cp .env.example .env            # set DATABASE_URL and AUTH_SECRET
npm ci
npx prisma migrate deploy       # or `npm run db:migrate` while changing the schema
npm run db:seed                 # optional demo user
npm run dev                     # http://localhost:3000
```

Production build without Docker: `npm run build && npm start` (`server.mjs` serves the build).

## Environment variables

| Variable         | Required | Default                                        | Description                                                                                   |
| ---------------- | -------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `DATABASE_URL`   | yes      | —                                              | PostgreSQL connection string. `connection_limit=5` is added unless the URL sets one.          |
| `AUTH_SECRET`    | yes      | —                                              | Signs session tokens. Generate with `openssl rand -hex 32`.                                   |
| `PORT`           | no       | `3000`                                         | Listening port.                                                                               |
| `HOSTNAME`       | no       | `0.0.0.0`                                      | Listening address.                                                                            |
| `SEED_DEMO_DATA` | no       | `false` (`true` in compose and `.env.example`) | Create the demo user and a sample project when the database has no users.                     |
| `BRAND_NAME`     | no       | `Syncbay`                                      | Name in the header (`--brand-name`).                                                          |
| `BRAND_LOGO_URL` | no       | —                                              | Logo image URL.                                                                               |
| `BRAND_PRIMARY`  | no       | `#06b6d4`                                      | Primary colour, hex (`--brand-primary`). Button text switches to black or white for contrast. |
| `LOG_LEVEL`      | no       | `info`                                         | `debug`, `info`, `warn` or `error`.                                                           |
| `APP_PORT`       | no       | `3000`                                         | Host port in `compose.yaml`.                                                                  |

The app exits at start-up with a clear message when `DATABASE_URL` or `AUTH_SECRET` is missing.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTP| S[server.mjs<br/>node:http, JSON logs,<br/>graceful shutdown]
  S --> P[proxy.ts<br/>CSP nonce, sign-in redirect]
  P --> RSC[Server Components<br/>pages read data]
  P --> SA[Server Actions<br/>zod + owner checks + rate limits]
  P --> A[Auth.js<br/>/api/auth/*]
  P --> H[/health]
  RSC --> DB[(PostgreSQL 16<br/>via Prisma)]
  SA --> DB
  A --> DB
  H --> DB
```

- `src/app/` — routes: landing, `sign-in`, `sign-up`, `projects`, `projects/[id]`, `health`, `api/auth`.
- `src/app/actions/` — Server Actions. Each one validates input, reads the session, applies the write limit and calls `src/lib/board.ts`.
- `src/lib/board.ts` + `src/lib/scopes.ts` — all data access, always scoped by owner.
- `src/auth.ts` — Auth.js config; the sign-in rate limit lives in `authorize`, so it also covers direct POSTs to the Auth.js endpoint.
- `server.mjs` — production entry around the Next.js standalone build.
- `docker-entrypoint.sh` — `prisma migrate deploy`, demo seed, then `exec node server.mjs`.
- `prisma/` — schema, migrations and seed. The data model is in [`docs/spec.md`](docs/spec.md).

The Docker image is multi-stage: `node:22-alpine` builds, and the runtime is `alpine` with only the Node.js binary, the standalone output, the musl Prisma engine and a pruned Prisma CLI (`scripts/bundle-prisma-cli.mjs`). It runs as the non-root `node` user. Measured size, memory and cold start are in [`docs/metrics.json`](docs/metrics.json).

The rate limiter is in memory, so it is per instance. Run one instance, or move `SlidingWindowLimiter` to Redis before scaling out.

## Tests

```sh
npm run lint && npm run format:check && npm run typecheck
npm test                                    # Vitest: validation, rate limits, authorization, config
docker compose up -d --wait                 # then, against the running stack:
APP_PORT=3000 npm run test:e2e              # Playwright (Chromium)
```

The end-to-end suite covers health, security headers, sign up → create project → add task → move to done → filter → edit → delete, invalid sign-up, wrong password, another user opening your project (404), the signed-out redirect and dark mode. It also writes the screenshots in `docs/screenshots/`. CI (`.github/workflows/ci.yml`) runs all of this on every push and pull request.

## Measured footprint

Measured on 2026-11-26 with Docker 29 on Linux; the raw numbers are in [`docs/metrics.json`](docs/metrics.json). Your hardware will give different numbers.

| Metric                                 | Value                                                     |
| -------------------------------------- | --------------------------------------------------------- |
| Image size (`docker image inspect`)    | 305.2 MB                                                  |
| Idle memory, app container             | 50.6 MB                                                   |
| Cold start until `/health` answers 200 | 2,769 ms (2.8 s)                                          |
| Base images                            | `node:22-alpine3.22`, `alpine:3.22`, `postgres:16-alpine` |

Image size is `docker image inspect --format '{{.Size}}'` divided by 10⁶. Idle memory is `docker stats --no-stream` for the app container after the stack is healthy, five requests and 60 s of idle time. Cold start is the time from `docker compose up -d app`, with the database services already healthy, until `/health` answers 200.

## Deploy on Syncbay

Click **Deploy to Syncbay** above. Syncbay reads [`syncbay.json`](syncbay.json): it provisions PostgreSQL into `DATABASE_URL`, generates `AUTH_SECRET`, builds the Dockerfile, checks `/health` and routes traffic to port 3000. Set `SEED_DEMO_DATA=false` for a real workspace.

## Community

- **Questions and ideas:** [Discussions](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/discussions). Ask in Q&A, and share what you built in Show and tell.
- **Bugs and feature requests:** [open an issue](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/issues/new/choose). New here? Try a [good first issue](https://github.com/MSNS-DEV/syncbay-template-nextjs-postgres/labels/good%20first%20issue).
- **Contributing:** read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).
- **Security:** report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE)

---

Built by [MSNS-DEV](https://github.com/MSNS-DEV) · Deploy on [Syncbay](https://syncbay.app)
