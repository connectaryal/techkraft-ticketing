# TechKraft Ticketing

Concert ticket booking app for the TechKraft assessment. It's a pnpm + Turborepo monorepo.

| Path              | Purpose                                         |
| ----------------- | ----------------------------------------------- |
| `apps/web`        | Next.js frontend (shadcn/ui), port 3000         |
| `apps/api`        | NestJS REST API, port 8000                      |
| `packages/db`     | Prisma schema, migrations and client (Postgres) |
| `packages/shared` | Shared types and Zod schemas                    |
| `packages/ui`     | shadcn/ui components                            |

## Getting Started

There are two ways to run the app:

- **Option A: Docker.** Runs the whole stack in containers. You only need Docker.
- **Option B: Local development.** Runs the apps on your machine with hot reload. PostgreSQL still runs in Docker.

Either way, once it's running you can open:

| Service    | URL                   |
| ---------- | --------------------- |
| Web        | http://localhost:3000 |
| API        | http://localhost:8000 |
| PostgreSQL | `localhost:5432`      |

> Both options use ports 3000, 8000 and 5432. Make sure nothing else is using them, and don't run both options at the same time.

### Option A: Docker

**Prerequisites:** Docker with Docker Compose v2.

```bash
git clone <repo-url> techkraft-ticketing
cd techkraft-ticketing

# Build the images and start PostgreSQL, migrations, API and web
docker compose --profile app up -d --build
```

If you have pnpm installed, you can use these shortcuts instead:

```bash
pnpm docker:up     # build and start everything
pnpm docker:logs   # follow the logs
pnpm docker:down   # stop and remove the containers (database data is kept)
```

How it works:

- The root `Dockerfile` builds the monorepo once and creates the `api` and `web` images.
- Containers start in this order: `postgres`, then `migrate`, then `api`, then `web`. The `migrate` container runs `prisma migrate deploy` once and exits.
- You don't need any `.env` files. Environment variables are set in `docker-compose.yml`.
- `NEXT_PUBLIC_API_URL` is baked in when the web image is built (a build arg in `docker-compose.yml`). If you change it, rebuild with `--build`.
- To also delete the database volume, run `docker compose --profile app down -v`.

### Option B: Local development

**Prerequisites:** Node.js 24+, pnpm 11, and Docker (for PostgreSQL).

```bash
git clone <repo-url> techkraft-ticketing
cd techkraft-ticketing

# 1. Install dependencies
pnpm install

# 2. Create the env files
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 3. Start PostgreSQL (only the database container)
pnpm db:up

# 4. Generate the Prisma client, apply migrations, and seed sample data
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# 5. Run web + api in watch mode
pnpm dev
```

To run a production build locally:

```bash
pnpm build
pnpm --filter api start:prod   # API on :8000
pnpm --filter web start        # web on :3000
```

Run `pnpm db:down` to stop PostgreSQL.

## Testing & Verification

Ensure PostgreSQL is running (`pnpm db:up`) and migrations are applied before running database-backed integration tests.

```bash
# Unit & frontend reliability tests across workspaces (Vitest)
pnpm test

# Real PostgreSQL API integration, concurrency, idempotency & lifecycle tests
pnpm --filter api test:e2e

# Schema validation & migration status
pnpm --filter @workspace/db db:validate
pnpm --filter @workspace/db exec prisma migrate status

# Formatting, typecheck, lint, and production builds
pnpm format
pnpm typecheck
pnpm lint
pnpm build
```

## Scripts

| Command                      | Description                                     |
| ---------------------------- | ----------------------------------------------- |
| `pnpm dev`                   | Run all apps in dev mode                        |
| `pnpm build`                 | Build all packages and apps                     |
| `pnpm typecheck`             | Type-check the workspace                        |
| `pnpm test`                  | Run unit tests across workspaces (`api`, `web`) |
| `pnpm --filter api test:e2e` | Run PostgreSQL integration & concurrency tests  |
| `pnpm lint`                  | Lint the workspace                              |
| `pnpm format`                | Format code with Prettier                       |
| `pnpm db:up/down`            | Start/stop local PostgreSQL (Docker)            |
| `pnpm db:generate`           | Generate the Prisma client                      |
| `pnpm db:migrate`            | Create/apply migrations (`prisma migrate dev`)  |
| `pnpm db:seed`               | Seed sample concert and ticket categories       |
| `pnpm db:studio`             | Open Prisma Studio                              |
| `pnpm docker:up`             | Build and start the full stack in Docker        |
| `pnpm docker:logs`           | Follow the logs from the Docker stack           |
| `pnpm docker:down`           | Stop the Docker stack                           |

## Production & Deployment

See [docs/production-deployment.md](docs/production-deployment.md) for production environment variables, independent deployment architecture, safe database migrations, backup/restore procedures, health checks, observability, and documented security boundaries.

## Adding UI components

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

Components go in `packages/ui/src/components`. Import them with `@workspace/ui/components/<name>`.
