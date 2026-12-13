# Production Readiness, Security & Deployment Guide

This guide documents production configuration, deployment architecture, database operations, observability, and known security boundaries for **TechKraft Ticket Booking (TechKraft Live)**.

---

## 1. Recommended Deployment Architecture

Keep `apps/web`, `apps/api`, and PostgreSQL independently deployable:

- **Frontend (`apps/web`)**: Deploy as a stateless Next.js 16 Node service (e.g. Docker `web` target, Cloud Run, Fly.io, Render, or Vercel). Communicates with `apps/api` over HTTPS (`NEXT_PUBLIC_API_URL` from browsers; optional `API_INTERNAL_URL` for private Server Component traffic).
- **Backend API (`apps/api`)**: Deploy as a stateless NestJS 12 container (`Dockerfile` target `api`) behind a TLS-terminating reverse proxy / load balancer. Runs graceful shutdown hooks (`SIGTERM`/`SIGINT`) via `app.enableShutdownHooks()`.
- **Database (`PostgreSQL 17`)**: Managed PostgreSQL instance (RDS, Cloud SQL, Neon, Supabase, or dedicated managed Postgres) with automated daily snapshots and Point-in-Time Recovery (PITR). For multi-replica API deployments, place **PgBouncer** (transaction pooling mode) in front of PostgreSQL.
- **Expiration Processing**: Currently runs in-process via `BookingExpirationScheduler` (`EXPIRATION_SWEEP_INTERVAL_MS`). Single-instance deployments work out of the box; multi-instance deployments should extract expiration to a dedicated worker or add `FOR UPDATE SKIP LOCKED` to candidate selection.

---

## 2. Production Environment Variables

Never commit `.env` files or production secrets to Git. Inject all values through your platform's secret manager.

### Backend (`apps/api`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `NODE_ENV` | Yes | `development` | Must be `production` in production (enables HSTS header and production guards). |
| `PORT` | Yes | `8000` (Docker: `8000`) | HTTP listen port for NestJS. |
| `WEB_URL` | Yes | `http://localhost:3000` | Exact allowed frontend origin for CORS (e.g. `https://tickets.example.com`). |
| `DATABASE_URL` | Yes | — | Server-only PostgreSQL connection string (`?sslmode=require` in production). |
| `DATABASE_POOL_MAX` | No | `12` | Max `pg.Pool` connections per API instance (`1–100`). |
| `RESERVATION_EXPIRATION_SECONDS` | No | `900` | Hold TTL in seconds before unpaid `PENDING` bookings expire (default 15 min). |
| `EXPIRATION_SWEEP_INTERVAL_MS` | No | `30000` | Interval in ms between background expiration sweeps. |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Sliding window duration (ms) for booking/payment mutation rate limiting. |
| `RATE_LIMIT_MAX_REQUESTS` | No | `60` | Max `POST /bookings` + `POST /bookings/:id/pay` requests per IP per window. |

### Frontend (`apps/web`)

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `NEXT_PUBLIC_API_URL` | Yes (build-time) | `http://localhost:8000` | Public HTTPS API base URL baked into client bundles (no trailing slash). |
| `API_INTERNAL_URL` | No (runtime) | falls back to `NEXT_PUBLIC_API_URL` | Server-only internal API URL for Next.js Server Components (never exposed to browser). |

---

## 3. Database Migrations, Seeding & Backup/Restore

### Safe Production Migrations

Always run **`prisma migrate deploy`** (never `prisma migrate dev` or `prisma db push`) as a one-off release job before rolling out new API containers:

```bash
pnpm --filter @workspace/db db:deploy
```

The `migrate` service in `docker-compose.yml` automates this step before starting `api`.

### Production Seed Guard

`packages/db/src/seed.ts` refuses to run when `NODE_ENV=production` unless `ALLOW_PRODUCTION_SEED=true` is explicitly set, preventing accidental catalog overwrites.

### Backup & Restore Procedures

1. **Automated Backups**: Enable daily automated snapshots + WAL archiving (PITR) on managed PostgreSQL with at least 7–30 days retention.
2. **Manual Logical Backup (`pg_dump`)**:
   ```bash
   pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" > "backup-$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
3. **Restore to a Staging/Recovery Database (`pg_restore`)**:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_DATABASE_URL" backup.dump
   ```
4. **Post-Restore Verification**: Run `pnpm --filter @workspace/db exec prisma migrate status` and verify inventory conservation:
   ```sql
   SELECT COUNT(*) FROM ticket_types
   WHERE "availableQuantity" + "reservedQuantity" + "soldQuantity" <> "totalQuantity";
   -- Must return 0
   ```

---

## 4. Operational Health Checks & Observability

### Health & Readiness Endpoints

- **Liveness**: `GET /api/v1/health` → `200 OK` (`{ status: "ok", service: "techkraft-ticketing-api", timestamp }`).
- **Readiness (DB)**: `GET /api/v1/health/db` → `200 OK` (`database: "connected"`) or `503 Service Unavailable` (`database: "disconnected"`).

### Structured Logging & Correlation IDs

- Every API response includes `X-Request-Id` (propagated if client sends a safe value, otherwise generated UUID).
- `BookingsService` and `HttpExceptionFilter` emit structured JSON log events without PII (no customer emails, names, passwords, or payment credentials):
  - `booking.created`
  - `booking.idempotency_replay` / `booking.idempotency_conflict`
  - `booking.inventory_insufficient`
  - `payment.finalized` / `payment.rejected_expired`
  - `booking.expiration_sweep`
  - `api.http_error` / `api.unhandled_exception`

### Recommended Production Metrics

- **Booking & Payment Counters**: `bookings_created_total`, `bookings_idempotency_conflict_total`, `bookings_insufficient_inventory_total`, `payments_finalized_total{outcome}`, `bookings_expired_total`, `rate_limit_429_total`.
- **Latency Histograms**: HTTP p50/p95/p99 by route (`POST /bookings`, `POST /bookings/:id/pay`, `GET /events/:slug`).
- **Database & Contention**: `pg_pool_active_connections`, `pg_pool_waiting_clients`, PostgreSQL `pg_stat_activity` lock waits on `ticket_types`, and transaction duration p95.

---

## 5. Known Security Limitations (Assignment Scope)

1. **Mocked Authentication & IDOR Boundary**: By design for this assignment, user authentication is mocked. Consequently, `GET /api/v1/bookings` returns recent bookings globally (optionally filtered by `?email=`), and `GET /api/v1/bookings/:id` / `POST /api/v1/bookings/:id/pay` authorize solely by booking UUID possession. **Before real-world production launch**, add authenticated user sessions/JWTs, bind `Booking.userId` to the authenticated principal, and enforce ownership checks on every booking read/mutation endpoint.
2. **Simulated Payments**: `POST /api/v1/bookings/:id/pay` accepts an explicit `SUCCESS`/`FAILURE` outcome for testing. In production, replace this with a real payment provider (e.g. Stripe) using server-created payment intents and cryptographically signed webhook verification.
3. **In-Memory Rate Limiting**: The built-in sliding-window limiter protects a single API instance. Multi-instance production deployments should enforce shared rate limiting at the API gateway / edge or via a shared store.
