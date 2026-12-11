# Architecture

- Use a pnpm and Turborepo monorepo.
- `apps/web`: Next.js frontend with shadcn/ui.
- `apps/api`: NestJS REST API.
- `packages/shared`: Shared types and validation schemas.
- `packages/db`: Prisma schema and database utilities.
- PostgreSQL is the source of truth.
- Keep the backend as a modular monolith.
- Keep business logic in the backend.
- Use database transactions and row-level locking for inventory reservations.
- Prevent duplicate bookings with idempotency keys.
- Keep the implementation simple, maintainable, and testable.

## Setup Decisions

- Prisma 7 uses the `prisma-client` generator (ESM) and the `@prisma/adapter-pg` driver adapter. The client is generated into `packages/db/src/generated` (gitignored).
- `packages/db` and `packages/shared` are compiled to `dist/` with `tsc`, so the ESM NestJS API can import them at runtime. Turbo builds them before `dev`, `typecheck` and `test`.
- The API is reached through a global `PrismaModule`/`PrismaService` (`apps/api/src/prisma`).
- Ports: web runs on 3000, the API on 4000. The API allows CORS from `WEB_ORIGIN`.
- Env files: `packages/db/.env` (Prisma CLI), `apps/api/.env`, `apps/web/.env.local`. Each has a matching `.env.example`.
- Local PostgreSQL 17 runs via the root `docker-compose.yml`.
- The root multi-stage `Dockerfile` builds the monorepo once and has these targets: `build` (full workspace, used by the `migrate` service), `api` and `web`. The `migrate`, `api` and `web` compose services use the `app` profile (`pnpm docker:up`), so `pnpm db:up` still starts only Postgres.
