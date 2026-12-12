import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Calendar, Clock, MapPin } from "lucide-react"
import { EventInfoPanel } from "@/components/events/event-info-panel"
import { EventTicketSelector } from "@/components/events/event-ticket-selector"
import { getEventBySlug } from "@/lib/mock-data"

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
  const event = getEventBySlug(slug)

  if (!event) {
    notFound()
  }

  return (
    <div>
      {/* Event Banner */}
      <section className="relative overflow-hidden border-b border-border bg-neutral-950 text-white">
        <div className="absolute inset-0">
          <Image
            src={event.heroImage}
            alt={event.title}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/70 to-neutral-950/45" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-neutral-300 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to concert overview</span>
          </Link>

          <div className="mt-6 max-w-3xl space-y-4">
            <p className="text-sm font-medium text-amber-300">{event.artist}</p>
            <h1 className="font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {event.title}
            </h1>
            <p className="text-sm leading-relaxed text-neutral-200 sm:text-base">
              {event.description}
            </p>

            <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-2 text-sm text-neutral-200">
              <span className="inline-flex items-center gap-2">
                <Calendar
                  className="size-4 text-amber-400"
                  aria-hidden="true"
                />
                {event.dayOfWeek}, {event.displayDate}
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="size-4 text-amber-400" aria-hidden="true" />
                Doors {event.doorsTime}, Show {event.showTime}
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="size-4 text-amber-400" aria-hidden="true" />
                {event.venueName}, {event.city}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Ticket Selection + Summary */}
      <section className="border-b border-border bg-background">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <EventTicketSelector event={event} initialTier={tier} />
        </div>
      </section>

      {/* Schedule & Venue Information */}
      <section className="bg-secondary/30">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <EventInfoPanel event={event} />
        </div>
      </section>
    </div>
  )
}
