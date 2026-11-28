# Spec: Next.js 16 & PostgreSQL — team task board

## Purpose

A production-shaped starter that shows how a modern Next.js app talks to PostgreSQL:
Server Components read data, Server Actions write it, Auth.js protects it, Prisma
migrates it at start-up. The product is a small task board: every user owns
projects, every project holds tasks that move through `todo → doing → done`.

It deploys to Syncbay (or anywhere Docker runs) with one Postgres service and one
generated secret.

## Features

- **Accounts:** sign up, sign in and sign out with email + password (Auth.js v5
  credentials provider, bcryptjs cost 12, JWT sessions in an httpOnly cookie).
- **Projects:** create, rename and delete (cascades to tasks). A user only ever
  sees their own projects.
- **Tasks:** title, optional description, status (`todo` | `doing` | `done`),
  optional due date. Create, edit, change status with buttons (no drag and drop),
  delete. Filter the list by status (`?status=todo`). Counts per status.
- **Optimistic UI:** status changes, new tasks and deletes render immediately
  (`useOptimistic`) and reconcile with the Server Action result.
- **Authorization:** every read and write is scoped by the signed-in user's id
  in the query itself (`where: { id, ownerId }`). A foreign or unknown id is a
  404, never a 403, so ids cannot be probed.
- **Rate limiting:** in-memory sliding windows. Sign-in: 5 attempts / 15 min per
  client IP + email and 20 / 15 min per email from any IP. Sign-up: 5 / hour per
  client IP. The client IP is the right-most `X-Forwarded-For` hop (the one the
  nearest proxy appended). Writes are limited per user (120 / min).
- **Demo data:** with `SEED_DEMO_DATA=true` and an empty `User` table, start-up
  creates `demo@syncbay.app` / `demo-password` with a sample project.
- **Branding:** `BRAND_NAME`, `BRAND_LOGO_URL`, `BRAND_PRIMARY`
  (`--brand-primary`, `--brand-name` CSS variables).
- **Dark mode:** follows `prefers-color-scheme`, with a toggle that is
  remembered in `localStorage`.

## Data model (Prisma, PostgreSQL 16)

| Model     | Fields                                                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`    | `id` cuid PK, `email` unique (stored lower-case), `name`, `passwordHash`, `createdAt`                                                                                                                                   |
| `Project` | `id` cuid PK, `name` (1–80), `ownerId` → `User` (cascade), `createdAt`, `updatedAt`; index `(ownerId, createdAt)`                                                                                                       |
| `Task`    | `id` cuid PK, `projectId` → `Project` (cascade), `title` (1–200), `description` (≤ 2000, nullable), `status` enum `TODO`/`DOING`/`DONE`, `dueDate` date nullable, `createdAt`, `updatedAt`; index `(projectId, status)` |

## Routes

| Route                  | Kind                   | Notes                                                                |
| ---------------------- | ---------------------- | -------------------------------------------------------------------- |
| `/`                    | page                   | Landing page; signed-in users are redirected to `/projects`          |
| `/sign-in`, `/sign-up` | pages + Server Actions | Validation and rate-limit errors are shown inline                    |
| `/projects`            | page                   | List with per-status counts, create form                             |
| `/projects/[id]`       | page                   | Task board for one project, `?status=` filter, rename/delete project |
| `/health`              | route handler          | `SELECT 1`; `200 {"status":"ok","checks":{"db":"ok"}}` or `503`      |
| `/api/auth/*`          | Auth.js                | Session, CSRF and sign-out endpoints                                 |

Server Actions: `signUpAction`, `signInAction`, `signOutAction`, `createProject`,
`renameProject`, `deleteProject`, `createTask`, `updateTask`, `setTaskStatus`,
`deleteTask`. Each validates its input with zod, checks the session and scopes
the database query by owner.

`proxy.ts` sets a per-request CSP nonce and the security headers, and redirects
signed-out visitors away from `/projects/*`.

## Runtime

- Next.js `output: "standalone"`, started by `server.mjs`: a thin entry that runs
  the Next request handler on a plain `http` server, logs one JSON line per
  request (method, path, status, duration ms), and on SIGTERM/SIGINT stops
  accepting, waits up to 10 s for in-flight requests, disconnects Prisma and exits 0.
- `docker-entrypoint.sh` runs `prisma migrate deploy`, then the seed (only when
  enabled and the DB is empty), then `exec node server.mjs`.
- Prisma pool: `connection_limit=5` appended when the URL sets none.

## Environment variables

| Variable         | Required | Default                            | Purpose                                 |
| ---------------- | -------- | ---------------------------------- | --------------------------------------- |
| `DATABASE_URL`   | yes      | —                                  | PostgreSQL connection string            |
| `AUTH_SECRET`    | yes      | —                                  | Signs session JWTs (32+ random bytes)   |
| `PORT`           | no       | `3000`                             | Listening port                          |
| `HOSTNAME`       | no       | `0.0.0.0`                          | Listening address                       |
| `SEED_DEMO_DATA` | no       | `false` (`true` in `.env.example`) | Seed the demo user when the DB is empty |
| `BRAND_NAME`     | no       | `Syncbay`                          | Name in the header                      |
| `BRAND_LOGO_URL` | no       | —                                  | Logo image URL                          |
| `BRAND_PRIMARY`  | no       | `#06b6d4`                          | Primary colour (hex)                    |
| `LOG_LEVEL`      | no       | `info`                             | `debug` / `info` / `warn` / `error`     |

## Services

- PostgreSQL 16 (`postgres:16-alpine` locally; `{ "type": "postgres", "env": "DATABASE_URL" }` on Syncbay).

## Non-goals

- Teams, invitations, workspaces or sharing projects between users.
- OAuth providers, email verification, password reset (needs an email service).
- Drag and drop, real-time collaboration, file attachments.
- Distributed rate limiting (one instance; swap the store for Redis to scale out).
