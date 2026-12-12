import Link from "next/link"
import { notFound } from "next/navigation"
import { AlertCircle, ArrowLeft, Calendar, Clock, MapPin } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Heading } from "@workspace/ui/components/heading"
import { EventInfoPanel } from "@/components/events/event-info-panel"
import { EventTicketSelector } from "@/components/events/event-ticket-selector"
import { ApiClientError, getEventBySlug } from "@/lib/api-client"
import { adaptEventDetail, type LiveConcertEvent } from "@/lib/event-adapter"

export const dynamic = "force-dynamic"

interface EventDetailsPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ tier?: string }>
}

export default async function EventDetailsPage({
  params,
  searchParams,
}: EventDetailsPageProps) {
  const { slug } = await params
  const { tier } = await searchParams

  let event: LiveConcertEvent | null = null
  let errorMessage: string | null = null

  try {
    const detail = await getEventBySlug(slug)
    event = adaptEventDetail(detail)
  } catch (error) {
    if (error instanceof ApiClientError && error.isNotFound) {
      notFound()
    }
    errorMessage =
      error instanceof ApiClientError
        ? error.message
        : "Unable to load event details right now."
  }

  if (errorMessage || !event) {
    return (
      <div className="container mx-auto py-16">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Unable to Load Concert Details
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              {errorMessage ?? "This event could not be loaded."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={`/events/${slug}`}
                className="inline-flex h-10 items-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
              >
                Retry
              </Link>
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                Return Home
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const totalRemaining = event.tiers.reduce(
    (sum, item) => sum + item.remaining,
    0
  )

  return (
    <div>
      {/* Editorial Box-Office Hero */}
      <section className="border-b border-border bg-secondary/35">
        <div className="container mx-auto py-8 lg:py-12">
          {/* Top Breadcrumb & Live Availability */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Concert Overview</span>
            </Link>

            <Badge
              variant={totalRemaining > 0 ? "success" : "destructive"}
              className="font-mono tabular-nums"
            >
              <span
                className="size-1.5 rounded-full bg-current"
                aria-hidden="true"
              />
              {totalRemaining > 0
                ? `On Sale · ${totalRemaining} seats left`
                : "Sold Out"}
            </Badge>
          </div>

          {/* Main Editorial Split */}
          <div className="grid items-center gap-8 pt-8">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="font-mono font-medium uppercase tracking-wider text-brand">
                {event.artist}
              </span>
              {event.supportActs.length > 0 && (
                <>
                  <span className="text-border" aria-hidden="true">
                    /
                  </span>
                  <span className="text-muted-foreground">
                    With {event.supportActs.join(" & ")}
                  </span>
                </>
              )}
            </div>

            <Heading size="h1" className="lg:text-5xl">
              {event.title}
            </Heading>

            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {event.description}
            </p>

            <dl className="grid grid-cols-1 gap-4 border-t border-border pt-6 text-sm sm:grid-cols-3 sm:gap-6">
              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Date
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {event.dayOfWeek}, {event.displayDate}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Doors / Show
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {event.doorsTime} / {event.showTime}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Venue
                  </dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {event.venueName}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {event.city}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* Ticket Selection + Summary */}
      <section className="border-b border-border bg-background">
        <div className="container mx-auto py-10 lg:py-12">
          <EventTicketSelector event={event} initialTier={tier} />
        </div>
      </section>

      {/* Schedule & Venue Information */}
      <section className="bg-secondary/30">
        <div className="container mx-auto py-12 lg:py-16">
          <EventInfoPanel event={event} />
        </div>
      </section>
    </div>
  )
}
