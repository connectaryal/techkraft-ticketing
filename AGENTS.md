# Project Instructions — TechKraft Ticket Booking

You are working on **TechKraft Ticket Booking (TechKraft Live)**, a concert ticket booking monorepo built with Next.js, NestJS, Prisma, and PostgreSQL.

## Read Context First

This repository uses the **six-file context methodology** under `context/`. Before making changes, read the relevant files in order:

1. `context/overview.md` — product overview, goals, constraints, domain glossary, pricing, and core user flows.
2. `context/architecture.md` — stack, monorepo boundaries, `/api/v1` modules, database domain, booking lifecycle, and core invariants.
3. `context/ui-context.md` — visual philosophy, OKLCH design tokens, typography, `@workspace/ui` conventions, and required pages.
4. `context/code-standards.md` — naming, NestJS/Next.js/Zod/Prisma patterns, testing standards, and Prettier formatting rules.
5. `context/ai-workflow-rules.md` — scoping, feature implementation lifecycle, correctness-first rules, and pre-completion checks.
6. `context/progress-tracker.md` — current phase, feature audit status, and verified commit history.

## Core Rules

- **Architecture & Boundaries:** Preserve the pnpm + Turborepo monorepo (`apps/web`, `apps/api`, `packages/ui`, `packages/shared`, `packages/db`). Keep `apps/api` as a NestJS modular monolith, keep business logic in NestJS services, and reuse `@workspace/ui` (shadcn/ui) for frontend primitives.
- **TypeScript & Contracts:** Use strict TypeScript throughout (avoid `any`). Define shared request/response Zod schemas once in `packages/shared/src/schemas` and reuse them across both `apps/web` and `apps/api`.
- **Booking & Inventory Correctness:** Use PostgreSQL as the source of truth. Enforce inventory invariants (`availableQuantity + reservedQuantity + soldQuantity = totalQuantity`, all nonnegative) at the database level, use transactions with deterministic row-level locking, enforce database-backed idempotency, calculate prices on the backend in integer cents with unit price snapshots, and prevent double-release on terminal booking transitions. Never rely on frontend checks or Redis locks for correctness.
- **Testing & Verification:** Write unit tests and real PostgreSQL integration/concurrency tests for critical business logic. Never treat mocked tests as proof of concurrency safety, and never claim unverified functionality or test results.
- **Scope & Simplicity:** Work incrementally on one unit at a time, avoid unnecessary dependencies or abstractions, and do not modify unrelated files.
- **Documentation:** Update `context/` docs and `context/progress-tracker.md` when architecture, contracts, database models, or verified implementation status change.

## Development Approach & Checks

Follow **Understand → Plan → Implement → Test → Review**. Prefer simple, maintainable solutions over unnecessary complexity.

Before concluding code changes, run the relevant checks and report actual results:

- `pnpm format`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm build` (when appropriate)
