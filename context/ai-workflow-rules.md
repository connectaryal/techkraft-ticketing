# AI Workflow Rules

## Spec-Driven Development Approach

TechKraft Ticket Booking uses the **six-file context methodology**. The files under `context/` (`overview.md`, `architecture.md`, `ui-context.md`, `code-standards.md`, `ai-workflow-rules.md`, `progress-tracker.md`) alongside `AGENTS.md` define what the product is, how it is architected, how code is structured, and what is currently verified.

- **Read Before Writing:** Always read `AGENTS.md`, `context/overview.md`, `context/architecture.md`, and other relevant context files before implementing any feature or modifying architecture.
- **Implement Against Specs:** Inspect the existing repository first. Never guess or invent architectural patterns, database fields, or styling rules that contradict the context specifications.
- **Resolve Ambiguity First:** If a requirement is missing or unclear, or if a change materially alters architecture or requirements, clarify and update context documentation before generating speculative code.
- **Preserve Existing Architecture:** Keep the established monorepo structure (`apps/web`, `apps/api`, `packages/ui`, `packages/shared`, `packages/db`), keep backend business logic in NestJS, and keep PostgreSQL as the source of truth.

## Scoping Rules

1. **One Unit at a Time:** Work only on the task explicitly requested — a single slice of functionality (e.g. one API endpoint, one transactional workflow, or one frontend view) per iteration.
2. **Small Verifiable Steps:** Keep changes focused and reviewable so they can be immediately verified with `pnpm typecheck`, `pnpm lint`, `pnpm test`, or UI checks.
3. **No Unrelated Boundary Mixing:** Avoid modifying shared schema contracts, Prisma migrations, and frontend UI in a single unmanageable changeset without incremental verification.
4. **Stop After Requested Scope:** Do not implement future steps or automatically continue to another task without approval.

## When to Split Work

Split an implementation step into smaller chunks if:

- It combines a new database schema/migration with heavy UI refactoring.
- It touches multiple unrelated domain modules (e.g. modifying Event listing logic while implementing Payment simulation or Reservation expiration).
- It changes core shared packages (`packages/ui`, `packages/shared`, `packages/db`) that affect both `apps/api` and `apps/web` simultaneously.

## Feature Implementation Lifecycle (Checklist)

When introducing or extending a feature, strictly follow this order:

1. **Schema & Contracts First:** Define or update request/response Zod schemas and inferred types in `packages/shared/src/schemas/<feature>.ts` and export them from `packages/shared/src/index.ts`.
2. **Database & Migrations (when needed):** Update the Prisma schema and SQL integrity constraints in `packages/db`, then run `pnpm db:migrate` and `pnpm db:generate`.
3. **API Module:** Create or update `apps/api/src/<feature>/` (`<feature>.module.ts`, `<feature>.controller.ts`, `<feature>.service.ts`) keeping controllers thin and business logic in services.
4. **Register API Module:** Add the module to `imports` in `apps/api/src/app.module.ts`.
5. **Backend Tests:** Write unit tests and real PostgreSQL integration/concurrency tests in `apps/api` covering happy paths, edge cases, failure paths, and race conditions.
6. **Web API Helpers:** Create or update typed API client functions in `apps/web/lib/` using shared schemas from `@workspace/shared`.
7. **Web Components:** Implement or update focused components in `apps/web/components/<domain>/`, reusing shared primitives from `@workspace/ui`.
8. **Route Configuration:** Add or update the Next.js App Router page in `apps/web/app/`.
9. **Progress & Docs Update:** Mark verified items in `context/progress-tracker.md` and update relevant documentation when architecture, models, contracts, or commands change.

## Correctness-First Rules (Booking & Inventory)

When implementing or modifying booking, inventory, payment simulation, or expiration workflows:

- Preserve PostgreSQL inventory invariants (`availableQuantity + reservedQuantity + soldQuantity = totalQuantity`, all nonnegative).
- Use PostgreSQL transactions with deterministic row-level locking on `TicketType` rows; reject the entire booking if any requested tier lacks availability.
- Enforce database-backed idempotency (`idempotencyKey` + normalized payload hash) and single terminal booking transitions so inventory is never released twice.
- Calculate all prices on the backend in integer cents from database values and persist unit price snapshots on `BookingItem`.
- Never claim concurrency safety without passing PostgreSQL integration tests.

## Decision Priority

When making implementation decisions, prioritize in order:

1. Assignment requirements.
2. Data integrity and correctness.
3. Existing project architecture.
4. Maintainability and testability.
5. Simplicity.
6. Performance where relevant.

Avoid overengineering for hypothetical requirements.

## Quality & Pre-Completion Verification

Before concluding a task, run the relevant verification checks:

1. `pnpm format` — Format modified files according to Prettier standards.
2. `pnpm typecheck` — Must pass across all apps and packages with zero errors.
3. `pnpm lint` — Ensure no lint regressions or broken imports.
4. `pnpm test` — Run relevant unit, API integration, and PostgreSQL concurrency tests (and `pnpm build` when appropriate).
5. Verify inventory invariants, deterministic lock ordering, idempotency, and server-side pricing on any booking/inventory changes.
6. Inspect the final diff to ensure no unrelated files, `.env` secrets, or unintended artifacts were modified.
7. **Completion Report:** Summarize what was implemented, files created/modified, important decisions, commands actually executed with their actual results, and any remaining issues or environment limitations. Never claim a command succeeded without verifying its output.
