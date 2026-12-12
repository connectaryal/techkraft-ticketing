# Architecture Context

This document defines the structural architecture, system boundaries, integration protocols, and invariants for **TechKraft Ticket Booking (TechKraft Live)**.

Keep the implementation straightforward, maintainable, and testable as a pnpm + Turborepo monorepo with a NestJS modular monolith backend and PostgreSQL as the source of truth.

## Stack

| Layer                  | Technology                                                    | Role                                                                       |
| ---------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Monorepo Engine**    | Turborepo + pnpm workspaces                                   | Monorepo task orchestration, caching, workspace package linking            |
| **Frontend Web App**   | Next.js 16 (App Router) + React 19 + TypeScript               | Concert discovery, event details, checkout, booking result, and history UI |
| **UI Components**      | `@workspace/ui` (shadcn/ui + Base UI) + Tailwind CSS + Lucide | Accessible, reusable UI primitives and shared design tokens                |
| **Backend API**        | NestJS 12 (Node ≥ 20.9, TypeScript)                           | Modular monolith REST API, validation, booking lifecycle, payment sim      |
| **Database & ORM**     | PostgreSQL 17 + Prisma 7 (`@prisma/adapter-pg`)               | Relational source of truth, migrations, SQL integrity constraints, seeds   |
| **Shared Contracts**   | `@workspace/shared` (Zod 4 + TypeScript)                      | Single source of truth for request/response schemas, types, and enums      |
| **Testing**            | Vitest + Supertest                                            | Unit tests, API integration tests, PostgreSQL transaction/concurrency runs |
| **Local Containers**   | Docker Compose                                                | Local PostgreSQL 17 and containerized `migrate`, `api`, and `web` services |

## Monorepo Workspaces

```text
techkraft-ticketing/
├── apps/
│   ├── api/                 ← NestJS REST API modular monolith (port 4000)
│   └── web/                 ← Next.js 16 App Router frontend (port 3000)
├── packages/
│   ├── db/                  ← Prisma schema, migrations, seed scripts, DB client
│   ├── shared/              ← Shared Zod schemas, API contracts, types, enums
│   ├── ui/                  ← Shared shadcn/ui components + Tailwind tokens
│   ├── eslint-config/       ← Shared ESLint configuration
│   └── typescript-config/   ← Shared TypeScript configurations
├── context/                 ← Project documentation and development guidelines
├── docker-compose.yml
├── turbo.json
└── pnpm-workspace.yaml
```

Preserve this workspace structure unless a change is justified.

## Packages & Dependencies

- **`@workspace/shared`**: Defines shared request/response Zod schemas (`packages/shared/schemas`), API contracts, shared enums, and constants that genuinely belong across `apps/web` and `apps/api`.
- **`@workspace/ui`**: Shared React UI component library powered by shadcn/ui (Base UI preset), Tailwind CSS, and Lucide icons.
- **`@workspace/db`**: Owns the Prisma schema, SQL migrations (including custom integrity constraints), seed scripts, and exported Prisma client configured for PostgreSQL.

Avoid coupling frontend and backend to implementation-specific code.

## System Boundaries

| Module / Layer     | Owns & Manages                                                                                  | Must NOT Do                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `apps/api`         | Business logic, NestJS services, transactions, row-level locking, pricing, payment simulation   | Must not expose unvalidated payloads or raw internal database errors   |
| `apps/web`         | Next.js App Router pages, layouts, presentation components, frontend state, API client calls    | Must not query PostgreSQL directly or duplicate backend business rules |
| `packages/db`      | Prisma schema, database migrations, SQL constraints, seed scripts, Prisma client exports        | Must not contain HTTP controllers, UI logic, or business orchestration |
| `packages/shared`  | Pure data contracts, Zod schemas, inferred TypeScript types, shared domain enums/constants      | Must not contain framework-specific logic, DB calls, or UI components  |
| `packages/ui`      | Reusable, accessible React design primitives and Tailwind styling utilities                     | Must not depend on app routes, mock data, or domain API calls          |

```mermaid
flowchart TD
    subgraph Client["Client Layer"]
        Web["apps/web (Next.js 16 App Router)"]
    end

    subgraph Shared["Shared Packages"]
        Schemas["packages/shared (Zod Contracts)"]
        UI["packages/ui (shadcn/ui)"]
    end

    subgraph Backend["apps/api (NestJS Modular Monolith)"]
        Validation["Request Validation (Zod / Pipes)"]
        Controllers["Thin REST Controllers (/api/v1)"]
        Services["Domain Services (Events, Bookings, Payments)"]
        Expiration["Reservation Expiration Process"]
    end

    subgraph Data["Data Layer"]
        DBPkg["packages/db (Prisma Client)"]
        Postgres[("PostgreSQL 17 (Source of Truth)")]
    end

    Web --> UI
    Web --> Schemas
    Web -->|"HTTP REST (/api/v1)"| Validation
    Validation --> Controllers --> Services
    Services --> Schemas
    Services --> DBPkg
    Expiration --> DBPkg
    DBPkg -->|"Transactions & Row Locks"| Postgres
```

## Backend Modules & API Design

Organize `apps/api` by business domain as a modular monolith. Keep controllers thin and place all business logic in services. Do not introduce additional modules without a clear responsibility.

Expected modules:

- `HealthModule` — service and database readiness checks.
- `EventsModule` — concert listings, event details, and live ticket availability.
- `BookingsModule` — atomic multi-category reservation, idempotency, booking lookup, and expiration handling.
- `PaymentsModule` — payment simulation (only if it provides meaningful separation from `BookingsModule`).

### REST API Endpoints

All endpoints are served under the global prefix `/api/v1`:

- `GET /api/v1/health` — API health check.
- `GET /api/v1/health/db` — PostgreSQL connectivity check.
- `GET /api/v1/events` — list events with ticket summaries.
- `GET /api/v1/events/:slug` — event details and real-time ticket category availability.
- `POST /api/v1/bookings` — create an idempotent, atomic `PENDING` booking reservation.
- `POST /api/v1/bookings/:id/pay` — simulate payment (`SUCCESS` or `FAILURE`) to transition a locked `PENDING` booking to `CONFIRMED` (`reserved` → `sold`) or `FAILED` (`reserved` → `available`).
- `GET /api/v1/bookings/:id` — fetch single booking details and status.
- `GET /api/v1/bookings` — list booking history.

Follow consistent HTTP status codes and meaningful error responses.

## Database Domain & Booking Lifecycle

Core relational models in `packages/db`:

- `Event`
- `TicketType`
- `Booking`
- `BookingItem`

Use database relationships, foreign keys, unique constraints, indexes, and custom SQL `CHECK` constraints where Prisma schema validation alone is insufficient.

### Inventory Model

Each `TicketType` maintains four nonnegative integer counters:

- `totalQuantity`
- `availableQuantity`
- `reservedQuantity`
- `soldQuantity`

Required invariant:

```text
availableQuantity + reservedQuantity + soldQuantity = totalQuantity
```

### Booking Lifecycle

Expected booking states:

- `PENDING` — inventory has been reserved (`available` → `reserved`).
- `CONFIRMED` — payment simulation succeeded (`reserved` → `sold`).
- `FAILED` — payment simulation failed and inventory was released (`reserved` → `available`).
- `EXPIRED` — reservation timed out and inventory was released (`reserved` → `available`).

```mermaid
stateDiagram-v2
    [*] --> PENDING: Atomic reservation\n(available -> reserved)
    PENDING --> CONFIRMED: Payment success\n(reserved -> sold)
    PENDING --> FAILED: Payment failure\n(reserved -> available)
    PENDING --> EXPIRED: Hold timeout\n(reserved -> available)
    CONFIRMED --> [*]
    FAILED --> [*]
    EXPIRED --> [*]
```

Only valid transitions from `PENDING` to a single terminal state are permitted.

## Runtime & Deployment

| App / Service | Runtime / Profile           | Notes                                                                               |
| ------------- | --------------------------- | ----------------------------------------------------------------------------------- |
| `postgres`    | Docker (`postgres:17-alpine`) | Primary PostgreSQL database on port `5432` with persistent volume and healthcheck. |
| `migrate`     | Docker (`app` profile)      | Runs `pnpm db:deploy` once against healthy PostgreSQL, then exits.                  |
| `api`         | Docker (`app` profile) / Node | NestJS REST API on port `4000`; waits for `postgres` and `migrate`.               |
| `web`         | Docker (`app` profile) / Node | Next.js 16 frontend on port `3000`; configured with `NEXT_PUBLIC_API_URL`.        |

## Core System Invariants

1. **Inventory Conservation Invariant:** For every `TicketType`, `availableQuantity + reservedQuantity + soldQuantity = totalQuantity` and all four counts must remain nonnegative. Enforce this at the PostgreSQL level, not only in application code.
2. **Transactional Row-Locking Invariant:** Booking creation executes inside a single PostgreSQL transaction:
   1. Validate the event and requested ticket types.
   2. Normalize requested items.
   3. Acquire row-level locks on requested `TicketType` rows in deterministic order (preventing deadlocks).
   4. Recheck availability after acquiring locks.
   5. Calculate prices using database values.
   6. Create the `PENDING` booking and `BookingItem` rows.
   7. Move inventory from `availableQuantity` to `reservedQuantity`.
   8. Commit all changes atomically.
   If any requested category lacks sufficient inventory, reject the entire booking. Never use Redis locks as the correctness mechanism, and never make external payment calls while a database transaction is open.
3. **Single Terminal Transition Invariant:** Payment finalization and reservation expiration must lock the booking row and guarantee that only one terminal transition (`CONFIRMED`, `FAILED`, or `EXPIRED`) succeeds. Inventory must never be released more than once.
4. **Database-Backed Idempotency Invariant:** Booking creation requires an `idempotencyKey` stored with a stable hash of the normalized request payload and a database unique constraint:
   - Same key + same normalized payload → return the original booking.
   - Same key + different payload → return `409 Conflict`.
   - Concurrent requests with the same key must never create duplicate bookings.
5. **Server-Side Pricing & Snapshot Invariant:** Ticket prices (`VIP`: `10000` cents, `Front Row`: `5000` cents, `General Admission`: `1000` cents) are always computed on the backend from database values. Never trust client-provided prices or totals, and store the unit price snapshot in each `BookingItem`.
6. **Contract-First Invariant:** Request and response schemas are defined in `@workspace/shared` (`packages/shared/schemas`) with Zod and reused across both `apps/web` and `apps/api`.

## Frontend Architecture

- Use Next.js App Router with Server Components by default; introduce Client Components only when interactivity requires them.
- Keep route-level pages focused and compose from reusable domain components and `@workspace/ui` primitives.
- Keep API access separate from presentation components.
- Keep temporary static mock data isolated from UI components and replace it incrementally with live `/api/v1` responses.

## Testing & Reliability

Prioritize verification across:

- **Unit tests** for pure business logic, payload normalization, and pricing calculations.
- **PostgreSQL integration tests** for transactional booking behavior and database-enforced constraints.
- **Concurrency tests** proving zero overselling and deadlock-free deterministic locking under parallel reservation requests.
- **Idempotency tests** covering replay, payload conflict (`409 Conflict`), and concurrent duplicate submits.
- **Booking lifecycle tests** covering payment success, payment failure, expiration, and concurrent finalization-vs-expiration races (double-release prevention).
- **Frontend booking-flow tests** validating selection, checkout validation, and status rendering.

The PostgreSQL database must enforce critical integrity rules rather than relying solely on frontend or service-level validation.
