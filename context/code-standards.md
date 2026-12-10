# Code Standards

## General

- Use TypeScript throughout the project.
- Prefer readable, maintainable code.
- Avoid `any`; use proper types.
- Keep functions and components focused.
- Avoid unnecessary abstractions and dependencies.

## Naming

- Components: PascalCase.
- Variables and functions: camelCase.
- Constants: UPPER_SNAKE_CASE.
- Files: kebab-case where appropriate.
- Database models: PascalCase.
- Database fields: camelCase.

## Frontend

- Use functional React components.
- Keep components focused and reusable.
- Use shadcn/ui components.
- Separate API calls from presentation.
- Validate forms using Zod.

## Backend

- Follow NestJS module conventions.
- Keep controllers thin.
- Put business logic in services.
- Validate incoming requests.
- Handle errors consistently.

## Database

- Use Prisma for database operations.
- Use migrations for schema changes.
- Store monetary values as integer cents.
- Protect inventory operations with transactions.
- Never rely on frontend validation for business rules.

## Git

- Use meaningful commit messages.
- Keep commits focused.
- Do not commit secrets, environment files, or generated build artifacts.
