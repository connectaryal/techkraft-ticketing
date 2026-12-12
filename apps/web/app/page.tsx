import Image from "next/image"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Music2,
  Ticket,
} from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Heading } from "@workspace/ui/components/heading"
import { EventInfoPanel } from "@/components/events/event-info-panel"
import { TicketTierPreviewGrid } from "@/components/tickets/ticket-tier-preview-grid"
import {
  ApiClientError,
  getEventBySlug,
  getEvents,
} from "@/lib/api-client"
import { adaptEventDetail, type LiveConcertEvent } from "@/lib/event-adapter"
import { formatCurrency, formatEventDateParts } from "@/lib/formatters"
import type { EventSummary } from "@workspace/shared"

export const dynamic = "force-dynamic"

interface HomePageData {
  featuredEvent: LiveConcertEvent | null
  otherEvents: EventSummary[]
  errorMessage: string | null
}

async function loadHomePageData(): Promise<HomePageData> {
  try {
    const events = await getEvents()
    if (events.length === 0) {
      return { featuredEvent: null, otherEvents: [], errorMessage: null }
    }

    const primarySummary = events[0]!
    const primaryDetail = await getEventBySlug(primarySummary.slug)

    return {
      featuredEvent: adaptEventDetail(primaryDetail),
      otherEvents: events.slice(1),
      errorMessage: null,
    }
  } catch (error) {
    const message =
      error instanceof ApiClientError
        ? error.message
        : "Unable to load concerts right now. Please try again shortly."
    return {
      featuredEvent: null,
      otherEvents: [],
      errorMessage: message,
    }
  }
}

export default async function HomePage() {
  const { featuredEvent: event, otherEvents, errorMessage } =
    await loadHomePageData()

  if (errorMessage) {
    return (
      <div className="container mx-auto py-16">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Box Office Temporarily Unavailable
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {errorMessage}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
              >
                Retry
              </Link>
              <Link
                href="/bookings"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                My Bookings
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="container mx-auto py-16">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Ticket className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              No Concerts On Sale Yet
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              There are currently no published concerts available for booking.
              Check back soon for upcoming live releases.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const lowestPrice =
    event.tiers.length > 0
      ? Math.min(...event.tiers.map((tier) => tier.priceCents))
      : 0
  const totalRemaining = event.tiers.reduce(
    (sum, tier) => sum + tier.remaining,
    0
  )

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-neutral-950 text-white">
        <div className="absolute inset-0">
          <Image
            src={event.heroImage}
            alt={`${event.title} live stage performance at ${event.venueName}`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/95 via-neutral-950/75 to-neutral-950/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/25 to-neutral-950/60" />
        </div>

        <div className="container relative flex min-h-[640px] flex-col justify-between gap-10 py-10 lg:min-h-[calc(100svh-4.5rem)] lg:py-14">
          {/* Top Editorial Masthead */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 font-mono uppercase tracking-wider text-emerald-300">
                <span
                  className="size-1.5 rounded-full bg-emerald-400"
                  aria-hidden="true"
                />
                {totalRemaining > 0 ? "On Sale Now" : "Sold Out"}
              </span>
              <span className="text-white/25" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-white/85">{event.artist}</span>
            </div>

            <div className="font-mono uppercase tracking-wider text-neutral-300 tabular-nums">
              {event.dayOfWeek} · {event.displayDate} · {event.city}
            </div>
          </div>

          {/* Main Asymmetric Grid */}
          <div className="grid items-end gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left: Title, Subtitle & CTAs */}
            <div className="space-y-6 lg:col-span-7">
              <Heading size="hero" className="text-white">
                {event.title}
              </Heading>

              <p className="max-w-xl text-base leading-relaxed text-neutral-200 sm:text-lg">
                {event.subtitle}
              </p>

              {event.supportActs.length > 0 && (
                <p className="text-sm text-neutral-300">
                  <span className="text-neutral-400">With special guests </span>
                  <span className="font-medium text-white">
                    {event.supportActs.join(" & ")}
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={`/events/${event.slug}`}
                  className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-brand px-6 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Ticket className="size-4" aria-hidden="true" />
                  <span>Get Tickets</span>
                  {lowestPrice > 0 && (
                    <span className="border-l border-white/25 pl-2.5 font-mono text-xs font-normal tabular-nums opacity-95">
                      From {formatCurrency(lowestPrice)}
                    </span>
                  )}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>

                <Link
                  href="/bookings"
                  className="inline-flex h-12 items-center rounded-lg border border-white/20 bg-white/5 px-5 text-sm font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  My Bookings
                </Link>
              </div>
            </div>

            {/* Right: Box-Office Availability Sheet */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-white/15 bg-neutral-950/80 backdrop-blur-sm">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                  <div>
                    <p className="font-heading text-sm font-semibold text-white">
                      Box Office Availability
                    </p>
                    <p className="text-xs text-neutral-400">
                      Direct pricing · Zero hidden fees
                    </p>
                  </div>
                  <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs text-neutral-200 tabular-nums">
                    {totalRemaining} seats left
                  </span>
                </div>

                <ul className="divide-y divide-white/10">
                  {event.tiers.map((tier) => {
                    const isLowStock = tier.remaining <= 25
                    return (
                      <li key={tier.ticketTypeId}>
                        <Link
                          href={`/events/${event.slug}?tier=${encodeURIComponent(tier.ticketTypeId)}`}
                          className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-white/5 focus-visible:bg-white/10 focus-visible:outline-none"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white group-hover:text-brand-foreground">
                              {tier.name}
                            </p>
                            <p className="truncate text-xs text-neutral-400">
                              {tier.sectionLabel}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-4 text-right">
                            <span
                              className={
                                isLowStock
                                  ? "font-mono text-xs text-amber-300 tabular-nums"
                                  : "font-mono text-xs text-neutral-400 tabular-nums"
                              }
                            >
                              {tier.remaining} left
                            </span>
                            <span className="min-w-14 font-mono text-sm font-semibold text-white tabular-nums">
                              {formatCurrency(tier.priceCents)}
                            </span>
                            <ArrowRight
                              className="size-3.5 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Event Details Strip */}
          <dl className="grid grid-cols-1 gap-4 border-t border-white/15 pt-6 text-sm sm:grid-cols-3 sm:gap-6">
            <div className="flex items-start gap-3">
              <Calendar
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  Date
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {event.dayOfWeek}, {event.displayDate}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  Doors / Show
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {event.doorsTime} / {event.showTime}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-brand"
                aria-hidden="true"
              />
              <div>
                <dt className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                  Venue
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {event.venueName} · {event.city}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </section>

      {/* Ticket Category Preview */}
      <section className="border-b border-border bg-background">
        <div className="container py-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ticket Categories
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Live ticket categories inside {event.venueName}. Choose one tier
                or combine seats across sections in a single order.
              </p>
            </div>
            <Link
              href={`/events/${event.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand transition-opacity hover:opacity-80"
            >
              <span>Select seats &amp; quantities</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <TicketTierPreviewGrid event={event} />
        </div>
      </section>

      {/* Additional Concerts (when multiple events are published) */}
      {otherEvents.length > 0 && (
        <section className="border-b border-border bg-background">
          <div className="container py-14">
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              More Concerts On Sale
            </h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {otherEvents.map((item) => {
                const dateParts = formatEventDateParts(item.startDate)
                return (
                  <Card
                    key={item.id}
                    className="transition-colors hover:border-foreground/25"
                  >
                    <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
                      <div className="space-y-2">
                        <p className="font-mono text-xs uppercase tracking-wider text-brand">
                          {dateParts.displayDate}
                        </p>
                        <h3 className="font-heading text-lg font-semibold text-foreground">
                          {item.title}
                        </h3>
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                        <span>
                          {item.venue} · {item.location}
                        </span>
                        <Link
                          href={`/events/${item.slug}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:opacity-80"
                        >
                          <span>Tickets</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* Featured Concert & Venue */}
      <section className="border-b border-border bg-secondary/35">
        <div className="container py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-border bg-muted">
                <Image
                  src={event.venueImage}
                  alt={`Interior of ${event.venueName}`}
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="space-y-5 lg:col-span-6">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-brand">
                <Music2 className="size-4" aria-hidden="true" />
                <span>About the performance</span>
              </div>

              <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Staged at {event.venueName}
              </h2>

              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                {event.extendedDescription}
              </p>

              <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
                {event.highlights.map((highlight) => (
                  <div key={highlight.title} className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-foreground">
                      {highlight.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {highlight.detail}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Link
                  href={`/events/${event.slug}`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <span>Reserve Your Tickets</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Schedule & Venue Information */}
      <section className="bg-background">
        <div className="container py-16">
          <EventInfoPanel event={event} />
        </div>
      </section>
    </div>
  )
}
