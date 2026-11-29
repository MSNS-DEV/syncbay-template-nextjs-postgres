# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
- Community health files (contributing guide, Contributor Covenant 2.1, security policy, issue
  forms, pull request template) and a `release-announce` workflow that posts release notes to the
  Announcements discussion category.

### Security

- Sign-in is also limited per account (20 attempts / 15 min from any IP), sign-up is limited per IP
  only, and the client IP is the right-most `X-Forwarded-For` hop, so rotating that header or the
  email no longer bypasses the limits.
- `syncbay.json` defaults `SEED_DEMO_DATA` to `false`, so a one-click deploy never creates the demo
  account with its published password (local compose keeps it).
