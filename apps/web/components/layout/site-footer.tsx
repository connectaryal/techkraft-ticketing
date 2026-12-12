import Link from "next/link"
import { Ticket } from "lucide-react"
import { DEFAULT_EVENT_SLUG, getFeaturedEvent } from "@/lib/mock-data"

export function SiteFooter() {
  const event = getFeaturedEvent()

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-foreground"
            >
              <span className="flex size-7 items-center justify-center rounded-md bg-brand text-brand-foreground">
                <Ticket className="size-4" aria-hidden="true" />
              </span>
              <span>TechKraft Live</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Direct box-office ticketing for live performances at{" "}
              {event.venueName}. Transparent pricing, verified seat inventory,
              and instant digital pass issuance.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Box Office
              </h2>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <Link
                    href="/"
                    className="transition-colors hover:text-foreground"
                  >
                    Concert Overview
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/events/${DEFAULT_EVENT_SLUG}`}
                    className="transition-colors hover:text-foreground"
                  >
                    Select Tickets
                  </Link>
                </li>
                <li>
                  <Link
                    href="/checkout"
                    className="transition-colors hover:text-foreground"
                  >
                    Checkout
                  </Link>
                </li>
                <li>
                  <Link
                    href="/bookings"
                    className="transition-colors hover:text-foreground"
                  >
                    My Bookings
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-foreground">Venue</h2>
              <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                <p className="text-foreground/90">{event.venueName}</p>
                <p>{event.venueAddress}</p>
                <p>{event.city}</p>
                <p className="pt-1">Doors {event.doorsTime}</p>
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h2 className="text-sm font-semibold text-foreground">
                Support
              </h2>
              <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                <p>boxoffice@techkraft.live</p>
                <p>Daily 10:00 AM – 8:00 PM PT</p>
                <p className="pt-1 text-xs">
                  All tickets delivered digitally with scannable gate codes.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 TechKraft Live Box Office. All rights reserved.</p>
          <p>Press d anytime to switch between light and dark themes.</p>
        </div>
      </div>
    </footer>
  )
}
