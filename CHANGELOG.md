# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-26

### Added

- Team task board on Next.js 16 (App Router, Server Components, Server Actions, `output: "standalone"`) and React 19.
- Email + password accounts with Auth.js v5 (credentials provider, bcrypt cost 12, JWT sessions).
- Projects (create, rename, delete) and tasks (title, description, status, due date) with status filters and optimistic updates.
- Owner-scoped queries on every read and write; foreign ids answer 404.
- In-memory sliding-window rate limits for sign-in, sign-up and writes.
- Prisma 6 schema and migrations for PostgreSQL 16, applied by `prisma migrate deploy` at container start; optional demo seed.
- `GET /health`, JSON request logs, graceful shutdown, CSP with per-request nonces and security headers.
- Dark mode (system preference + toggle) and `BRAND_*` branding variables.
- Dockerfile, `compose.yaml`, `syncbay.json`, Vitest unit tests, Playwright e2e tests and CI.
