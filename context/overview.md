# TechKraft Ticket Booking — Product Overview

## Overview

TechKraft Ticket Booking (**TechKraft Live**) is a modern, reliable, and scalable concert ticket booking platform built for the assignment. It enables customers to discover concerts, explore ticket categories with real-time availability, reserve multiple ticket tiers atomically, complete simulated payments, and track their booking history — all through a fast, seamless box-office experience backed by strict PostgreSQL inventory consistency.

## Problem Statement

High-demand concert ticket releases routinely suffer from race conditions, overselling, inconsistent seat counts, duplicate charges on retry, and abandoned unpaid holds that lock up inventory indefinitely. Naive booking implementations rely on client-side checks or non-transactional updates that break down under concurrent traffic. TechKraft Ticket Booking solves this with a clean, database-backed modular monolith that enforces atomic multi-category reservations, deterministic row-level locking, idempotent booking creation, and automatic expiration of unpaid holds.

## Target Audience

- **Concertgoers / Customers (Primary):** Music fans discovering concerts, comparing ticket tiers (VIP, Front Row, General Admission), checking live availability, reserving tickets across one or more categories, and viewing booking confirmations and history.
- **Event Organizers / Box Office (Secondary):** Operators who rely on accurate real-time inventory tracking (`available`, `reserved`, `sold`), authoritative server-side pricing, and zero-oversell guarantees during high-traffic on-sale windows.
- **Engineering Reviewers / Maintainers:** Developers evaluating system correctness, transactional integrity, concurrency safety, code quality, and readiness to scale.

## Goals

1. **Booking Correctness & Inventory Consistency:** Guarantee zero ticket overselling under concurrent requests via PostgreSQL transactions, deterministic row-level locks, atomic multi-category reservations, and database-enforced invariants.
2. **Frictionless Booking Experience:** Deliver a clear, responsive, premium concert box-office UI for browsing events, selecting ticket quantities, reviewing dynamic price breakdowns, completing checkout, and inspecting booking status.
3. **Resilient Reservation Lifecycle:** Safely manage every booking state (`PENDING`, `CONFIRMED`, `FAILED`, `EXPIRED`) with idempotent creation, simulated payment finalization, and automatic expiration that never double-releases inventory.
4. **Scalability & Performance Design Targets:** Design the architecture with the following long-term growth targets in mind (design targets, not claims about current implementation or production performance):
   - Approximately 1 million daily active users.
   - Approximately 50,000 concurrent users.
   - Booking API p95 latency below 500 ms.
   - Four-nines availability as a long-term reliability objective.

## Constraints

- **PostgreSQL as Source of Truth:** All inventory state and integrity invariants (`availableQuantity + reservedQuantity + soldQuantity = totalQuantity`, nonnegative counts) are enforced at the PostgreSQL database level — never via frontend checks or Redis locks.
- **Monetary Precision & Server-Side Pricing:** All monetary values are stored and calculated as integer cents on the backend. Client-provided prices or totals are never trusted, and unit price snapshots are persisted on each booking item.
- **Database-Backed Idempotency:** Booking creation requires an idempotency key with a normalized payload hash. Replaying the same key with the same payload returns the original booking; replaying with a different payload returns `409 Conflict`.
- **Auth & Payment Scope:** Authentication can initially be mocked, and a real external payment provider is not required (payments are simulated with explicit success and failure paths).
- **Tech Stack & Monorepo Baseline:** TypeScript 5 monorepo (Turborepo + pnpm workspaces) with Next.js 16 (App Router) + React 19 + Tailwind CSS + shadcn/ui + Lucide (`apps/web`, `packages/ui`), NestJS 12 REST API modular monolith (`apps/api`), PostgreSQL + Prisma (`packages/db`), shared Zod schemas and API contracts (`packages/shared`), and Vitest for unit and PostgreSQL integration/concurrency testing. Preserve the established monorepo structure (`apps/web`, `apps/api`, `packages/ui`, `packages/shared`, `packages/db`, `context`) unless a change is justified.

## Ticketing Domain Glossary

| Term                   | Code Term         | Meaning                                                                                                                                      |
| ---------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Event / Concert**    | `Event`           | A concert listing with slug, title, description, date/time, venue, location, imagery, and associated ticket categories.                      |
| **Ticket Category**    | `TicketType`      | A pricing tier for an event (e.g., `VIP`, `Front Row`, `General Admission`) holding unit price in integer cents and inventory counters.      |
| **Inventory**          | Quantity Counters | Per-category stock split across `totalQuantity`, `availableQuantity`, `reservedQuantity`, and `soldQuantity`, strictly summing to total.     |
| **Booking**            | `Booking`         | A customer reservation for a single event tracking customer info, total amount in cents, lifecycle status, expiration time, and idempotency. |
| **Booking Item**       | `BookingItem`     | A line item within a booking linking a `TicketType`, requested quantity, and the snapshotted unit price in cents at reservation time.        |
| **Booking Status**     | `BookingStatus`   | Lifecycle state of a booking: `PENDING` (held), `CONFIRMED` (paid), `FAILED` (payment failed, released), or `EXPIRED` (timed out, released). |
| **Reservation Hold**   | `expiresAt`       | Time-bounded hold moving tickets from `availableQuantity` to `reservedQuantity` until payment succeeds, fails, or the hold expires.          |
| **Idempotency Key**    | `idempotencyKey`  | Client-supplied unique key paired with a normalized request payload hash to prevent duplicate bookings on retries or concurrent submits.     |
| **Payment Simulation** | Payment Endpoint  | Simulated payment step that transitions a locked `PENDING` booking to `CONFIRMED` (reserved → sold) or `FAILED` (reserved → available).      |
| **Booking Reference**  | Booking ID / Code | Unique identifier displayed on the booking result and history views for tracking reservation details and status.                             |

## Ticket Categories and Pricing

| Ticket Category   | Display Price | Stored Value (Cents) |
| ----------------- | ------------- | -------------------- |
| VIP               | $100          | `10000`              |
| Front Row         | $50           | `5000`               |
| General Admission | $10           | `1000`               |

All monetary values must be stored and calculated using integer cents.

## Core User Flows

1. **Event Discovery & Exploration:**
   - Customer lands on the Home page (`/`) to browse featured concerts, event metadata, and ticket category previews.
   - Navigates to an Event Details page (`/events/[slug]`) to inspect concert details, venue/date information, ticket tiers, prices, and real-time availability.
2. **Multi-Category Ticket Selection:**
   - Customer selects quantities across one or more ticket categories (e.g., VIP + General Admission) using accessible quantity selectors.
   - Dynamic booking summary updates selected line items and estimated totals before proceeding to checkout.
3. **Atomic Reservation & Checkout:**
   - Customer enters contact details on the Checkout page (`/checkout`), reviews the order summary, and submits the booking with an idempotency key.
   - Backend validates the event and items, acquires PostgreSQL row-level locks on requested `TicketType` rows in deterministic order, rechecks availability, calculates totals from database prices, creates a `PENDING` booking with price snapshots, and moves inventory from `availableQuantity` to `reservedQuantity` atomically.
   - If any requested category lacks sufficient availability, the entire booking is rejected with no partial reservation.
4. **Payment Simulation & Booking Finalization:**
   - Customer triggers simulated payment success or failure for a `PENDING` booking.
   - Backend locks the booking row and performs a single atomic terminal transition:
     - **Success (`CONFIRMED`):** Moves inventory from `reservedQuantity` to `soldQuantity`.
     - **Failure (`FAILED`):** Releases inventory from `reservedQuantity` back to `availableQuantity`.
   - Customer views the resulting state, booking reference, ticket breakdown, and total on the Booking Result page (`/booking/[id]`).
5. **Reservation Expiration & Inventory Release:**
   - Unpaid `PENDING` bookings past their expiration window are picked up by the expiration process.
   - Backend locks each expired booking, transitions it to `EXPIRED`, and releases `reservedQuantity` back to `availableQuantity` exactly once — preventing double-release even if racing with payment finalization.
6. **Booking History & Status Tracking:**
   - Customer visits My Bookings (`/bookings`) to view past and active bookings with references, event details, ticket quantities, total amounts, and current statuses (`PENDING`, `CONFIRMED`, `FAILED`, `EXPIRED`).
   - Selecting any booking opens `/booking/[id]` for the full reservation breakdown.

## Development Priorities

1. Build a complete frontend experience using static data.
2. Establish the database schema and migrations.
3. Configure the NestJS backend.
4. Implement event and ticket availability APIs.
5. Implement reliable booking and inventory reservation.
6. Implement payment simulation and reservation expiration.
7. Integrate the frontend with backend APIs.
8. Test, optimize, document, and prepare for deployment.

Develop incrementally. Complete and verify one implementation step before proceeding to the next.
