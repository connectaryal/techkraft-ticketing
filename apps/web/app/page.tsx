import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Calendar, Clock, MapPin, Music2, Ticket } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { EventInfoPanel } from "@/components/events/event-info-panel"
import { formatCurrency, getFeaturedEvent } from "@/lib/mock-data"

export default function HomePage() {
  const event = getFeaturedEvent()
  const lowestPrice = Math.min(...event.tiers.map((tier) => tier.priceCents))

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
            className="object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-neutral-950 via-neutral-950/80 to-neutral-950/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/85 via-transparent to-neutral-950/30" />
        </div>

        <div className="relative mx-auto flex min-h-[560px] max-w-6xl flex-col justify-end px-4 py-14 sm:px-6 md:min-h-[600px] md:py-20 lg:px-8">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90">
              <span>{event.artist}</span>
            </div>

            <h1 className="font-heading text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {event.title}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-neutral-200 sm:text-lg">
              {event.subtitle}
            </p>

            <dl className="grid max-w-xl grid-cols-1 gap-3 border-y border-white/15 py-4 text-sm sm:grid-cols-3 sm:gap-6">
              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 size-4 shrink-0 text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs text-neutral-400">Date</dt>
                  <dd className="font-medium text-white">
                    {event.dayOfWeek}, {event.displayDate}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 size-4 shrink-0 text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs text-neutral-400">Doors / Show</dt>
                  <dd className="font-medium text-white">
                    {event.doorsTime} / {event.showTime}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-amber-400"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs text-neutral-400">Venue</dt>
                  <dd className="font-medium text-white">
                    {event.venueName}, {event.city}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/events/${event.slug}`}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Ticket className="size-4" aria-hidden="true" />
                <span>Get Tickets</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>

              <Link
                href="/bookings"
                className="inline-flex h-12 items-center rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                View My Bookings
              </Link>

              <span className="ml-1 font-mono text-sm text-neutral-300 tabular-nums">
                From {formatCurrency(lowestPrice)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Ticket Category Preview */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ticket Categories
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Three distinct acoustic zones inside {event.venueName}. Choose
                one tier or combine seats across sections in a single order.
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

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {event.tiers.map((tier) => (
              <div
                key={tier.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-6 transition-colors hover:border-foreground/25"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-foreground">
                        {tier.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {tier.sectionLabel}
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      {formatCurrency(tier.priceCents)}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    {tier.description}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                  <Badge
                    variant={tier.remaining <= 25 ? "warning" : "secondary"}
                  >
                    <span className="font-mono tabular-nums">
                      {tier.remaining}
                    </span>{" "}
                    remaining
                  </Badge>

                  <Link
                    href={`/events/${event.slug}?tier=${tier.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-foreground transition-colors hover:text-brand"
                  >
                    <span>Select</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Concert & Venue */}
      <section className="border-b border-border bg-secondary/35">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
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
                Staged for Harbor Hall&apos;s cedar acoustics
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
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <EventInfoPanel event={event} />
        </div>
      </section>
    </div>
  )
}
