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
