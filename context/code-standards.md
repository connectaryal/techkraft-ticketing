# Code Standards

## Naming Conventions

| Entity                       | Convention         | Example                                        |
| ---------------------------- | ------------------ | ---------------------------------------------- |
| Database Models & Enums      | `PascalCase`       | `Event`, `TicketType`, `BookingStatus`         |
| Database Fields (Prisma)     | `camelCase`        | `availableQuantity`, `idempotencyKey`, `createdAt` |
| TypeScript / JavaScript Code | `camelCase`        | `createBooking`, `unitPriceCents`, `eventSlug` |
| Constants                    | `UPPER_SNAKE_CASE` | `EMAIL_PATTERN`, `STATUS_CONFIG`               |
| React Components             | `PascalCase`       | `BookingStatusBadge`, `BookingSummary`         |
| File & Folder Names          | `kebab-case`       | `booking-status-badge.tsx`, `booking.helpers.ts` |
| Zod Schemas                  | `camelCase` + `Schema` | `createBookingSchema`, `bookingResponseSchema` |
| Inferred Schema Types        | `PascalCase`       | `CreateBookingInput`, `BookingResponse`        |
| API Endpoints                | `/api/v1/kebab-case` | `/api/v1/events`, `/api/v1/bookings`         |

Follow existing framework and package conventions across the monorepo.

---

## General Principles

- Use TypeScript throughout the application; avoid `any`.
- Keep functions, services, and components focused and readable.
- Avoid unnecessary abstractions; reuse existing dependencies, schemas, and utilities.
- Always use the same request and response Zod schemas from `@workspace/shared` (`packages/shared/src/schemas`) on both client and server.
- Always separate UI presentation components from business logic and data-fetching code.

---

## Backend API Standards (`apps/api` — NestJS)

### Module Architecture

Organize domain features directly under `apps/api/src/<feature>/`:

```text
apps/api/src/<feature>/
├── <feature>.module.ts      ← imports PrismaModule, registers controller & service
├── <feature>.controller.ts  ← thin HTTP routes, Zod validation, status codes
├── <feature>.service.ts     ← business logic, transactions, Prisma queries
└── <feature>.helpers.ts     ← pure helpers (normalization, hashing, mapping) if needed
```

### Route & Controller Standards

- **Shared Zod Validation:** Validate request payloads using shared schemas from `@workspace/shared` (e.g. `@Body({ schema: createBookingSchema })`) rather than duplicating separate DTO classes.
- **Thin Controllers:** Keep HTTP parsing, header extraction, and status codes in controllers; delegate all domain logic to services.
- **Exception Handling:** Throw standard NestJS HTTP exceptions (`BadRequestException`, `NotFoundException`, `ConflictException`, etc.) for expected errors. Never leak raw database errors or sensitive internals in responses or logs.
- **ESM Imports:** Use explicit `.js` extensions for relative imports in TypeScript source files (`import { BookingsService } from './bookings.service.js'`).

### Transactions, Inventory & Concurrency Standards

- Use PostgreSQL transactions (`prisma.$transaction`) for all multi-step booking and inventory operations.
- Acquire row-level locks (`SELECT ... FOR UPDATE`) on requested `TicketType` rows in deterministic order (e.g. sorted by `id`) to prevent deadlocks.
- Always recheck availability after acquiring row locks; never partially reserve a multi-category booking.
- Preserve the inventory invariant (`availableQuantity + reservedQuantity + soldQuantity = totalQuantity`, all nonnegative).
- Enforce database-backed idempotency (`idempotencyKey` + stable hash of the normalized payload). Return the original booking on identical replay and `409 Conflict` on payload mismatch.
- Lock the booking row before terminal transitions (`CONFIRMED`, `FAILED`, `EXPIRED`) so inventory is never released twice.
- Do not rely on frontend checks or Redis locks for inventory correctness, and do not make external payment calls inside an open database transaction.

---

## Frontend Standards (`apps/web` — Next.js 16 App Router)

### Organization

```text
apps/web/
├── app/                  ← Next.js App Router pages and layouts
├── components/
│   ├── layout/           ← Navigation header, footer, page shell
│   ├── events/           ← Event cards, banners, concert details
│   ├── tickets/          ← Ticket tier cards and quantity selectors
│   ├── bookings/         ← Booking summary, status badges, detail views
│   └── forms/            ← Customer and checkout forms
├── hooks/                ← Reusable React hooks
└── lib/                  ← API helpers, formatters, validation, temporary mock data
```

### Component & State Rules

- Use functional React components and Next.js App Router conventions.
- Use **Server Components by default**; add `"use client"` only when interactivity requires it.
- Reuse shared primitives from `@workspace/ui/components/<component>` — never duplicate shadcn primitives in `apps/web`.
- Keep API access and mock data separate from presentation components.
- Validate user input using shared schemas from `@workspace/shared`.
- Handle loading, empty, error, and success states consistently across every view.
- Avoid unnecessary global state; keep local UI state close to where it is used.

---

## Schema Contracts (`packages/shared`)

1. **Single Source of Truth:** Define all request payloads, response shapes, and domain enums in `packages/shared/src/schemas/<domain>.ts` and re-export from `packages/shared/src/index.ts`.
2. **Inferred Types:** Export inferred types alongside schemas (`export type CreateBookingInput = z.infer<typeof createBookingSchema>`).
3. **Strict Request Payloads:** Use `z.strictObject(...)` on mutation schemas to reject unexpected fields.
4. **Validation & Security:** Never trust client-provided prices or totals; normalize request data (trim strings, lowercase emails, sort items) before hashing for idempotency.

---

## Database & Prisma Standards (`packages/db`)

- Use PostgreSQL as the source of truth and Prisma (`@prisma/adapter-pg`) for database access.
- Manage all schema changes through Prisma migrations (`pnpm db:migrate`); never modify production schemas manually.
- Store all monetary values as integer cents.
- Enforce critical integrity rules at the database level using foreign keys, unique constraints, indexes, and SQL `CHECK` constraints.
- Avoid unnecessary or N+1 database queries.

---

## Testing Standards

- Write unit tests for pure business logic, payload normalization, and pricing calculations.
- Write API integration tests (Vitest + Supertest) for endpoint validation, status codes, and error handling.
- Write **real PostgreSQL integration tests** for transactions, concurrent reservations, idempotency conflicts, and booking finalization-vs-expiration races.
- Never treat mocked tests as proof of database concurrency correctness.
- Keep tests deterministic, isolated, and maintainable.

---

## Code Formatting, Git & Quality Checks

### Formatting (Prettier)

1. **Frontend & Shared Packages (`apps/web`, `packages/*` — root `.prettierrc`):**
   - **Quotes:** Double quotes (`singleQuote: false`)
   - **Semicolons:** Omitted (`semi: false`)
   - **Indentation:** 2 spaces (`tabWidth: 2`)
   - **Trailing Commas:** ES5 (`trailingComma: "es5"`)
   - **Print Width:** 80 characters (`printWidth: 80`), LF line endings
   - **Tailwind Classes:** Sorted via `prettier-plugin-tailwindcss` across templates and inside `cn()` / `cva()` calls.
2. **Backend API (`apps/api` — `apps/api/.prettierrc`):**
   - **Quotes:** Single quotes (`singleQuote: true`)
   - **Semicolons:** Required (`semi: true`)
   - **Indentation:** 2 spaces (`tabWidth: 2`)
   - **Trailing Commas:** All (`trailingComma: "all"`)
   - **Print Width:** 80 characters (`printWidth: 80`)

### Git & Secrets

- Use meaningful, focused commit messages and keep changes reviewable.
- Keep secrets in environment variables; never commit `.env` files, credentials, or generated build artifacts.
- Avoid modifying unrelated files.

### Verification Commands

Run relevant quality checks after code changes:

- `pnpm format` — Prettier formatting.
- `pnpm lint` — ESLint / oxlint checks.
- `pnpm typecheck` — TypeScript type checks across workspaces.
- `pnpm test` — Unit and integration test suites.
- `pnpm build` — Production builds across workspaces.

Report only commands that were actually executed and their actual results.
