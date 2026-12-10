# UI Context

## Stack

- Next.js App Router
- React + TypeScript
- Tailwind CSS
- shadcn/ui with Base UI and base-nova preset
- Lucide icons

## Structure

- `components/ui`: shadcn components.
- `components/events`: Event-related components.
- `components/tickets`: Ticket selection components.
- `components/bookings`: Booking-related components.
- `lib`: Utilities and constants.
- `hooks`: Custom React hooks.

## Guidelines

- Use shadcn components before creating custom primitives.
- Keep components small and reusable.
- Use responsive layouts.
- Follow accessible UI practices.
- Maintain consistent spacing, typography, and colors.
- Handle loading, empty, error, and success states.
- Keep API calls and business logic outside UI components.
- Avoid unnecessary dependencies.
