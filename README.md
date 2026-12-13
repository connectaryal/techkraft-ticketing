# TechKraft Ticketing (TechKraft Live)

End-to-end concert ticket booking platform built with a **React + TypeScript** frontend, a **Node.js + TypeScript** backend, and **PostgreSQL + Prisma** as the transactional source of truth. Designed to prevent double-booking under high concurrency, support global users in USD, and provide a clean box-office booking experience.

## Technology Stack & Monorepo Structure

Managed as a `pnpm` + Turborepo monorepo:

| Path              | Technology / Role                                              |
| ----------------- | -------------------------------------------------------------- |
| `apps/web`        | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS (port `3000`) |
| `apps/api`        | NestJS 12 REST API modular monolith + TypeScript (port `8000`) |
| `packages/db`     | PostgreSQL 17 + Prisma 7 (`@prisma/adapter-pg`), SQL `CHECK` constraints, migrations, seed |
| `packages/shared` | Shared Zod 4 request/response schemas and TypeScript contracts |
| `packages/ui`     | Shared accessible shadcn/ui (Base UI) components and OKLCH tokens |

## Architecture Overview

- **Clear package boundaries:** `apps/web` handles rendering and client UX without touching the database; `apps/api` owns all business logic, pricing, transactions, and locking; `packages/shared` is the single source of truth for request/response validation schemas; `packages/db` owns the relational schema and constraints.
- **API routes (`/api/v1`):**
  - `GET /api/v1/health` & `GET /api/v1/health/db` — liveness and PostgreSQL readiness checks.
  - `GET /api/v1/events` & `GET /api/v1/events/:slug` — published concert catalog and live ticket tier availability.
  - `POST /api/v1/bookings` — idempotent, atomic multi-category ticket reservation (`PENDING`).
  - `POST /api/v1/bookings/:id/pay` — simulated payment finalization (`SUCCESS` → `CONFIRMED`, `FAILURE` → `FAILED`).
  - `GET /api/v1/bookings` & `GET /api/v1/bookings/:id` — booking history and single-booking lookup.
- **Ticket Tiers & Server-Authoritative Pricing (USD):**
  - **VIP:** `$100` (`10000` cents)
  - **Front Row:** `$50` (`5000` cents)
  - **General Admission:** `$10` (`1000` cents)
  - All monetary values are stored and calculated in integer cents on the backend with unit price snapshots persisted on each `BookingItem`. Client-supplied prices or totals are rejected (`z.strictObject`).

---

## Getting Started

There are two ways to run the app:

- **Option A: Docker.** Runs PostgreSQL, migrations, API, and web in containers.
- **Option B: Local development.** Runs web and API locally with hot reload; PostgreSQL runs in Docker.

Once running:

| Service    | URL                   |
| ---------- | --------------------- |
| Web        | http://localhost:3000 |
| API        | http://localhost:8000 |
| PostgreSQL | `localhost:5432`      |

> Both options use ports `3000`, `8000`, and `5432`. Do not run both options simultaneously.

### Option A: Docker

**Prerequisites:** Docker with Docker Compose v2.

```bash
git clone <repo-url> techkraft-ticketing
cd techkraft-ticketing

# Build images and start PostgreSQL, migrations, API, and web
docker compose --profile app up -d --build
```

Shortcut scripts:

```bash
pnpm docker:up     # build and start everything
pnpm docker:logs   # follow logs
pnpm docker:down   # stop containers (keeps database volume)
```

- Containers start in order: `postgres` (healthy) → `migrate` (`prisma migrate deploy`) → `api` (healthy via `/api/v1/health/db`) → `web`.
- To seed sample concert data in Docker: `docker compose --profile app run --rm migrate pnpm db:seed`.
- To reset the database volume: `docker compose --profile app down -v`.

### Option B: Local Development

**Prerequisites:** Node.js 24+, pnpm 11, and Docker (for PostgreSQL).

```bash
git clone <repo-url> techkraft-ticketing
cd techkraft-ticketing

# 1. Install dependencies
pnpm install

# 2. Create environment files
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 3. Start PostgreSQL
pnpm db:up

# 4. Generate Prisma client, apply migrations, and seed sample data
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# 5. Start web (:3000) and API (:8000) in watch mode
pnpm dev
```

To run production builds locally:

```bash
pnpm build
pnpm --filter api start:prod   # API on :8000
pnpm --filter web start        # web on :3000
```

Run `pnpm db:down` to stop PostgreSQL.

---

## Testing & Verification

Ensure PostgreSQL is running (`pnpm db:up`) and migrations are applied before running database-backed tests.

```bash
# Unit & frontend reliability tests across workspaces (Vitest)
pnpm test

# Real PostgreSQL API integration, 100-concurrent no-double-booking, idempotency & lifecycle tests
pnpm --filter api test:e2e

# Prisma schema validation & migration status
pnpm --filter @workspace/db db:validate
pnpm --filter @workspace/db exec prisma migrate status

# Formatting, typecheck, lint, and production builds
pnpm format
pnpm typecheck
pnpm lint
pnpm build
```

---

## Booking Flow & Double-Booking Prevention

Preventing double-booking under race conditions is enforced at the **PostgreSQL transaction and constraint layer** (see `apps/api/src/bookings/bookings.service.ts` and `packages/db/prisma/migrations/`):

1. **Inventory Conservation Invariant (Database `CHECK` Constraints):**
   Every `TicketType` row maintains four nonnegative counters enforced by PostgreSQL `CHECK` constraints:
   ```text
   availableQuantity + reservedQuantity + soldQuantity = totalQuantity
   ```
2. **Atomic Reservation with Deterministic Row-Level Locking (`POST /api/v1/bookings`):**
   - Request payloads are normalized (trimmed strings, lowercased email, sorted items) and hashed with SHA-256 alongside a required `Idempotency-Key`.
   - Inside a single PostgreSQL transaction, the API acquires row-level locks on all requested `ticket_types` rows in **deterministic ascending `id` order** (`SELECT ... FROM ticket_types WHERE id = ANY(...) ORDER BY id ASC FOR UPDATE`) to eliminate deadlocks when concurrent buyers select overlapping categories in different orders.
   - Availability is rechecked *after* acquiring row locks. If any category has insufficient seats, the transaction rolls back completely — **zero partial reservations**.
   - Inventory moves atomically (`availableQuantity → reservedQuantity`) in a single batched `UPDATE ... FROM unnest(...)`, and a `PENDING` booking with `expiresAt` and snapshotted unit prices is committed.
3. **Database-Backed Idempotency:**
   - `bookings.idempotencyKey` has a `UNIQUE` index. Replaying the same key with the same normalized payload returns the original booking (both sequentially and under concurrent retries); reusing a key with a different payload returns `409 Conflict`.
4. **Single Terminal Transition for Payment & Expiration (`POST /api/v1/bookings/:id/pay` & `expireExpiredBookings`):**
   - Payment simulation and reservation expiration both lock the `bookings` row first (`SELECT ... FROM bookings WHERE id = $1 FOR UPDATE`) before locking `ticket_types` in ascending ID order.
   - Only one transition out of `PENDING` can ever win (`CONFIRMED`: `reserved → sold`; `FAILED` or `EXPIRED`: `reserved → available`), preventing double-selling or double-releasing even when payment and expiration race concurrently.

---

## Key Technical Decisions & Trade-Offs

| Decision | Trade-Off & Rationale |
| --- | --- |
| **PostgreSQL pessimistic row locking (`FOR UPDATE`)** over optimistic locking or Redis locks | Guarantees strict ACID correctness with zero overselling and no split-brain risk between cache and DB. Trade-off: concurrent writes to the same hot `TicketType` row serialize on that row lock (mitigated at massive scale via inventory sharding/admission control). |
| **NestJS modular monolith** over microservices | Keeps booking, inventory, payment simulation, and expiration inside shared PostgreSQL transactions with simple local setup and low operational overhead, while preserving clear module boundaries (`events`, `bookings`, `health`). |
| **Two-phase reservation hold (`PENDING` → `CONFIRMED`/`FAILED`/`EXPIRED`)** | Prevents unpaid checkouts from holding seats indefinitely and ensures no external payment call is ever executed while holding open database locks. |
| **Integer cents + unit price snapshots** | Eliminates floating-point rounding bugs and ensures historical bookings remain accurate even if event pricing changes later. |
| **Mocked authentication & simulated payments** | Directly aligns with assignment constraints (no auth required, no real payment gateway) while keeping the domain boundaries clean for future auth and Stripe/webhook integration. |

---

## Scalability, Availability & Performance Design

### 1. Implemented & Verified Locally (Actual Evidence)
- **Implemented:** Deterministic `FOR UPDATE` row locking, PostgreSQL `CHECK` constraints, batched `unnest` inventory updates, `bookings_createdAt_idx` & `bookings_status_expiresAt_idx` indexes, bounded pagination, configurable `pg.Pool` (`DATABASE_POOL_MAX=12`), short-lived catalog `Cache-Control`, mutation rate limiting, and graceful shutdown.
- **Tested locally (single machine, Docker PostgreSQL 17):**
  - **Concurrency correctness:** 100 concurrent booking requests competing for 10 tickets → exactly 10 succeeded (`201`), 90 rejected (`409`), 0 oversells, 0 negative counts.
  - **Local API baseline (250 requests/endpoint @ concurrency 25, 3 tiers/booking):**
    - `GET /api/v1/events`: p50 `5.20 ms`, p95 `21.67 ms` (`3,296 req/s`)
    - `GET /api/v1/events/:slug`: p50 `4.68 ms`, p95 `8.14 ms` (`4,625 req/s`)
    - `POST /api/v1/bookings`: p50 `44.50 ms`, p95 `173.51 ms` (`361 req/s`)
    - `POST /api/v1/bookings/:id/pay`: p50 `34.13 ms`, p95 `124.60 ms` (`492 req/s`)
  - These are local single-node measurements and **do not** claim verified production capacity for 50,000 concurrent users or 1M DAU.

### 2. Proposed Architecture for Scale Targets (`~1M DAU`, `~50K Concurrent`, `99.99%` Availability, `p95 < 500ms`)

- **Horizontal Application Scaling & Load Balancing:** Run stateless `apps/web` and `apps/api` replicas across multiple Availability Zones behind L7 load balancers with health checks (`/api/v1/health/db`) and autoscaling on CPU and request latency.
- **Global Users & Edge Caching:** Serve static assets and catalog pages (`GET /events`) through a global CDN (CloudFront/Cloudflare) with short TTLs (`stale-while-revalidate`), keeping live reservation writes routed to the primary region while maintaining a single USD display currency and ISO-8601 UTC timestamps.
- **Database Capacity & Connection Pooling:** Place **PgBouncer** (transaction pooling mode) between API replicas and PostgreSQL so hundreds of API instances share a controlled pool without exhausting `max_connections`. Offload read-heavy queries (`GET /events`, `GET /bookings`) to PostgreSQL read replicas while keeping all `FOR UPDATE` reservation writes on the primary.
- **High-Contention Hot-Row Inventory (50K Concurrent Drop):** On a single viral concert, 50K concurrent writes to 1 `TicketType` row would exceed single-row lock throughput. Production scaling adds:
  1. **Virtual Waiting Room / Admission Control** at the edge to pace checkout entry to sustainable database commit rates and keep booking `p95 < 500ms`.
  2. **Inventory Bucketing / Sharding** (splitting a 10,000-seat GA tier across $K$ sub-buckets in PostgreSQL and routing buyers across buckets with fallback) to multiply write concurrency while keeping PostgreSQL as the source of truth.
- **Background Expiration Processing:** Extract `BookingExpirationScheduler` into a dedicated worker service using `SELECT ... FOR UPDATE SKIP LOCKED` (or a durable queue like SQS/Cloud Tasks) so multiple replicas never contend on the same expired bookings.
- **Four-Nines (`99.99%`) Availability & Recovery:** Multi-AZ primary + synchronous standby PostgreSQL with automated failover (<30s), zero-downtime rolling deployments with backward-compatible expand/contract migrations (`prisma migrate deploy`), automated daily snapshots + continuous WAL archiving (PITR), distributed rate limiting at the API gateway, and OpenTelemetry/Prometheus alerting on p95 latency, pool wait time, lock waits, and 5xx rates.

---

## Known Limitations

1. **Mocked Authentication:** No user login or session enforcement (per assignment scope); booking lookup and payment endpoints authorize by booking ID possession. Production requires JWT/session auth and `booking.userId` ownership checks.
2. **Simulated Payments:** Payment success/failure is explicitly triggered via API rather than a real payment processor + signed webhooks.
3. **Single-Node Rate Limiter & Scheduler:** Built-in sliding-window rate limiting and `setInterval` expiration sweep are in-process; multi-replica deployments require gateway/Redis rate limiting and `FOR UPDATE SKIP LOCKED` worker coordination.

---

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
