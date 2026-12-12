"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  MapPin,
  RefreshCw,
  Ticket,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import type {
  BookingFilterOption,
  BookingResponse,
} from "@workspace/shared"
import { BookingStatusBadge } from "@/components/bookings/booking-status-badge"
import { ApiClientError, getBookings } from "@/lib/api-client"
import { formatEventDateParts, formatExactCurrency } from "@/lib/formatters"

const FILTERS: { value: BookingFilterOption; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PENDING", label: "Pending" },
  { value: "FAILED", label: "Failed" },
  { value: "EXPIRED", label: "Expired" },
]

export default function MyBookingsPage() {
  const [bookings, setBookings] = React.useState<BookingResponse[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [filter, setFilter] = React.useState<BookingFilterOption>("ALL")

  const fetchBookings = React.useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const data = await getBookings()
      setBookings(data)
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to load booking history right now."
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void fetchBookings()
  }, [fetchBookings])

  const filteredBookings = React.useMemo(() => {
    if (filter === "ALL") {
      return bookings
    }
    return bookings.filter((booking) => booking.status === filter)
  }, [bookings, filter])

  function getCountForFilter(value: BookingFilterOption) {
    if (value === "ALL") {
      return bookings.length
    }
    return bookings.filter((booking) => booking.status === value).length
  }

  return (
    <div className="container mx-auto py-10 lg:py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track confirmed passes, pending reservations, failed payments, and
            expired holds.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90 sm:self-auto"
        >
          <Ticket className="size-4" aria-hidden="true" />
          <span>Book New Tickets</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="mt-8 flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {FILTERS.map((item) => {
          const active = filter === item.value
          const count = !isLoading ? getCountForFilter(item.value) : 0
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.value)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              )}
            >
              <span>{item.label}</span>
              <span
                className={cn(
                  "font-mono text-xs tabular-nums",
                  active ? "opacity-85" : "text-muted-foreground"
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className="mt-6 space-y-4"
          aria-busy="true"
          aria-label="Loading bookings"
        >
          {[0, 1, 2].map((index) => (
            <Card key={index}>
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                    <Skeleton className="h-6 w-64 max-w-full" />
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      <Skeleton className="h-3.5 w-44" />
                      <Skeleton className="h-3.5 w-40" />
                    </div>
                    <Skeleton className="h-4 w-52" />
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="space-y-1.5 sm:text-right">
                      <Skeleton className="h-3 w-10 sm:ml-auto" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <Skeleton className="h-9 w-28 rounded-lg" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : errorMessage ? (
        /* Error State */
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              Unable to Load Bookings
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              {errorMessage}
            </p>
            <Button
              type="button"
              onClick={() => void fetchBookings()}
              className="mt-6 bg-brand text-brand-foreground hover:bg-brand/90"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : filteredBookings.length === 0 ? (
        /* Empty State */
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Ticket className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              {filter === "ALL"
                ? "No bookings yet"
                : `No ${filter.toLowerCase()} bookings`}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
              {filter === "ALL"
                ? "Your concert reservations will appear here once you complete checkout."
                : "Try another status filter or create a new ticket reservation."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {filter !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setFilter("ALL")}
                  className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  Show All Bookings
                </button>
              )}
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
              >
                Get Tickets
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Booking Cards */
        <div className="mt-6 space-y-4">
          {filteredBookings.map((booking) => {
            const totalTickets = booking.items.reduce(
              (sum, item) => sum + item.quantity,
              0
            )
            const tierSummary = booking.items
              .map((item) => `${item.quantity} × ${item.ticketTypeName}`)
              .join(", ")
            const eventDate = booking.event
              ? formatEventDateParts(booking.event.startDate)
              : null

            return (
              <Card
                key={booking.id}
                className="transition-colors hover:border-foreground/25"
              >
                <CardContent className="p-5 sm:p-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-foreground">
                          {booking.bookingReference}
                        </span>
                        <BookingStatusBadge status={booking.status} />
                      </div>

                      <h2 className="text-lg font-semibold tracking-tight text-foreground">
                        {booking.event?.title ?? "Concert Booking"}
                      </h2>

                      {booking.event && eventDate && (
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="size-3.5" aria-hidden="true" />
                            {eventDate.dayOfWeek}, {eventDate.displayDate}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            {booking.event.venue}, {booking.event.location}
                          </span>
                        </div>
                      )}

                      <p className="text-sm text-foreground/85">
                        <span className="font-mono font-medium tabular-nums">
                          {totalTickets}
                        </span>{" "}
                        {totalTickets === 1 ? "ticket" : "tickets"} (
                        {tierSummary})
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <p className="text-xs text-muted-foreground">Total</p>
                        <p className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                          {formatExactCurrency(booking.totalAmount)}
                        </p>
                      </div>

                      <Link
                        href={`/booking/${booking.id}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span>View Details</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
