# TechKraft Ticketing

Concert ticket booking app for the TechKraft assessment. It's a pnpm + Turborepo monorepo.

| Path              | Purpose                                         |
| ----------------- | ----------------------------------------------- |
| `apps/web`        | Next.js frontend (shadcn/ui), port 3000         |
| `apps/api`        | NestJS REST API, port 4000                      |
| `packages/db`     | Prisma schema, migrations and client (Postgres) |
| `packages/shared` | Shared types and Zod schemas                    |
| `packages/ui`     | shadcn/ui components                            |

## Prerequisites

- Node.js 24+, pnpm 11
- Docker (for local PostgreSQL)

## Setup

```bash
pnpm install

# Environment files
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# Start PostgreSQL
pnpm db:up

# Apply migrations (once models exist)
pnpm db:migrate

# Run web + api in watch mode
pnpm dev
```

## Scripts

| Command            | Description                                    |
| ------------------ | ---------------------------------------------- |
| `pnpm dev`         | Run all apps in dev mode                       |
| `pnpm build`       | Build all packages and apps                    |
| `pnpm typecheck`   | Type-check the workspace                       |
| `pnpm test`        | Run unit tests                                 |
| `pnpm lint`        | Lint the workspace                             |
| `pnpm db:up/down`  | Start/stop local PostgreSQL (Docker)           |
| `pnpm db:generate` | Generate the Prisma client                     |
| `pnpm db:migrate`  | Create/apply migrations (`prisma migrate dev`) |
| `pnpm db:studio`   | Open Prisma Studio                             |

## Adding UI components

```bash
pnpm dlx shadcn@latest add button -c apps/web
```

Components go in `packages/ui/src/components`. Import them with `@workspace/ui/components/<name>`.
