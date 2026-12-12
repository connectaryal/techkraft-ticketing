# UI Context

## Visual Philosophy & Theme

TechKraft Ticket Booking (**TechKraft Live**) is designed as a **premium, modern, editorial concert box-office experience**.

- **Concert Box-Office First:** Prioritize high-quality concert imagery, clear visual hierarchy, strong typography, and unmistakable ticket pricing and availability. Avoid generic dashboard layouts, excessive gradients, unnecessary glassmorphism, and overuse of rounded cards.
- **Clarity Under Pressure:** Ticket selection, live availability, booking summaries, and checkout forms must remain effortless to scan and act on during high-demand ticket drops.
- **Restrained Motion:** Use minimal, purposeful transitions and respect `prefers-reduced-motion` (enforced globally in `packages/ui/src/styles/globals.css`).
- **Mode Support:** Both Light and Dark modes are supported via `next-themes` (`ThemeProvider`) with warm neutral surfaces and a vermilion/terracotta brand accent.

## Design Tokens & Colors

UI tokens are defined via OKLCH CSS variables in `packages/ui/src/styles/globals.css` and mapped through Tailwind CSS 4 (`@theme inline`) and `@workspace/ui`.

| Role                | CSS Variable         | Light Mode               | Dark Mode                |
| ------------------- | -------------------- | ------------------------ | ------------------------ |
| Page Background     | `--background`       | `oklch(0.985 0.004 85)`  | `oklch(0.13 0.006 60)`   |
| Foreground / Text   | `--foreground`       | `oklch(0.145 0.008 60)`  | `oklch(0.96 0.006 80)`   |
| Card / Surface      | `--card`             | `oklch(0.996 0.002 85)`  | `oklch(0.165 0.007 60)`  |
| Muted Background    | `--muted`            | `oklch(0.95 0.006 80)`   | `oklch(0.21 0.008 60)`   |
| Muted Foreground    | `--muted-foreground` | `oklch(0.47 0.01 65)`    | `oklch(0.68 0.01 75)`    |
| Border              | `--border`           | `oklch(0.895 0.008 78)`  | `oklch(1 0 0 / 11%)`     |
| Primary Action      | `--primary`          | `oklch(0.17 0.01 55)`    | `oklch(0.955 0.008 80)`  |
| Brand Accent        | `--brand`            | `oklch(0.58 0.19 34)`    | `oklch(0.60 0.19 34)`    |
| Focus Ring          | `--ring`             | `oklch(0.58 0.19 34)`    | `oklch(0.66 0.19 36)`    |
| Destructive / Error | `--destructive`      | `oklch(0.56 0.22 27)`    | `oklch(0.68 0.19 24)`    |
| Base Corner Radius  | `--radius`           | `0.5rem`                 | `0.5rem`                 |

### Status Badges & Booking State Colors

| Status                    | Usage                                                      | Variant / Tone        |
| ------------------------- | ---------------------------------------------------------- | --------------------- |
| **Confirmed / Available** | Payment succeeded, tickets secured, category in stock      | `success` (Emerald)   |
| **Pending / Low Stock**   | Active reservation hold awaiting payment, limited seats    | `warning` (Amber)     |
| **Failed**                | Payment simulation failed, reserved inventory released     | `destructive` (Red)   |
| **Expired / Sold Out**    | Reservation hold timed out or ticket category exhausted    | `secondary` / Muted   |

## Typography

Configured via `next/font/google` in `apps/web/app/layout.tsx`:

- **Display / Headings:** `Space Grotesk` (`--font-display` → `--font-heading`, weights `500`, `600`, `700`) for hero titles, concert names, and section headers.
- **Body / UI:** `Inter` (`--font-sans`) for body copy, navigation, form labels, and general UI controls.
- **Monospace:** `Geist Mono` (`--font-mono`) for booking references, ticket quantities, and monetary amounts where tabular alignment improves scannability.
- **Scale:**
  - `h1`: Hero & page titles (`font-heading`, strong tracking).
  - `h2`: Section headings & card/order headers (`font-heading`).
  - `body`: `14px`–`16px` (`text-sm` / `text-base`) — Default UI, event descriptions, and form controls.
  - `caption / meta`: `12px` (`text-xs text-muted-foreground`) — Timestamps, venue metadata, availability notes, and helper text.

## Component Conventions

- **Shared UI Primitives:** Always import shared primitives from `@workspace/ui/components/<component>` (e.g. `Badge`, `Button`, `Card`, `Input`, `Label`, `Separator`, `Skeleton`), built with shadcn/ui (`base-nova` preset on Base UI) and Tailwind CSS 4. Never move shared UI primitives into `apps/web` or recreate one-off inputs/buttons.
- **Icons:** Use **Lucide React** (`lucide-react`) exclusively. Never use raw emojis in UI text, status indicators, or action buttons.
- **Server-First Rendering:** Use Next.js App Router Server Components by default; introduce Client Components only when interactivity requires them.
- **Separation of Concerns:** Keep business logic and API access outside presentation components. Format all currency values consistently from integer cents.
- **Consistent States:** Every interactive view must handle loading (`Skeleton`), empty, error, and success states cleanly.

### Component Organization

In `apps/web`:

- `components/layout` — navigation header, footer, and shared page chrome.
- `components/events` — event cards, hero banners, and concert details.
- `components/tickets` — ticket tier cards and accessible quantity selectors.
- `components/bookings` — booking summary, status badges, and booking detail views.
- `components/forms` — customer information and checkout forms.
- `lib` — utilities, formatters, constants, and API client helpers.
- `hooks` — reusable React hooks.

Follow existing repository folders and avoid creating duplicate component systems.

## Required Pages & Routes

| Route             | Page           | Key Elements                                                                                                      |
| ----------------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `/`               | Home           | Concert hero section, featured event, event info, ticket category preview, Get Tickets CTA, navigation, footer    |
| `/events/[slug]`  | Event Details  | Concert banner & description, date/time/venue/location, ticket tiers with prices & availability, quantity selectors, dynamic booking summary, Continue to Checkout CTA |
| `/checkout`       | Checkout       | Selected ticket categories & quantities, customer info form, order summary, price breakdown, validation, submission |
| `/booking/[id]`   | Booking Result | Supports `PENDING`, `CONFIRMED`, `FAILED`, and `EXPIRED` states; displays reference, event, customer, items, total |
| `/bookings`       | My Bookings    | Booking history list with reference, event details, ticket quantities, total, status badge, detail link, empty state |

## Static Data & API Integration

- Keep temporary static mock data centralized and separate from UI components.
- Replace mock data incrementally as `/api/v1` endpoints become available:
  - Replace mock event data and ticket availability with live API responses.
  - Submit bookings and payment simulations through the API with idempotency keys.
  - Display authoritative backend booking statuses (`PENDING`, `CONFIRMED`, `FAILED`, `EXPIRED`).
- Never duplicate backend business rules (pricing, locking, availability invariants) in the frontend.

## Accessibility & Responsiveness

- Maintain WCAG AA color contrast (`4.5:1` for normal text, `3:1` for large headings and interactive controls).
- Use semantic HTML, accessible form labels, `aria-hidden="true"` on decorative icons, and full keyboard navigability across quantity selectors, forms, and navigation.
- Support **Mobile**, **Tablet**, and **Desktop** breakpoints, paying particular attention to ticket quantity controls, sticky/stacked booking summaries, checkout forms, and mobile navigation.
- Every page must feel cohesive with consistent typography, color tokens, spacing, buttons, form controls, card treatments, and status indicators.
