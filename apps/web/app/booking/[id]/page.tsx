"use client"

import * as React from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Ticket,
  TimerOff,
  User,
  XCircle,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Separator } from "@workspace/ui/components/separator"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import type {
  ApiBookingStatus,
  BookingResponse,
  PaymentSimulationOutcome,
} from "@workspace/shared"
import { BookingStatusBadge } from "@/components/bookings/booking-status-badge"
import {
  ApiClientError,
  getBookingById,
  payBooking,
} from "@/lib/api-client"
import { useBookingStore } from "@/lib/booking-store"
import {
  formatEventDateParts,
  formatExactCurrency,
  formatTimestamp,
  getBookingStatusNote,
} from "@/lib/formatters"

const STATUS_BANNER: Record<
  ApiBookingStatus,
  {
    title: string
    Icon: typeof CheckCircle2
    containerClass: string
    iconClass: string
  }
> = {
  CONFIRMED: {
    title: "Booking Confirmed",
    Icon: CheckCircle2,
    containerClass:
      "border-emerald-600/25 bg-emerald-600/10 dark:border-emerald-500/30 dark:bg-emerald-500/10",
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  PENDING: {
    title: "Awaiting Payment Confirmation",
    Icon: Clock,
    containerClass:
      "border-amber-600/25 bg-amber-600/10 dark:border-amber-500/30 dark:bg-amber-500/10",
    iconClass: "text-amber-700 dark:text-amber-400",
  },
  FAILED: {
    title: "Booking Failed",
    Icon: XCircle,
    containerClass:
      "border-destructive/30 bg-destructive/10 dark:border-destructive/40 dark:bg-destructive/15",
    iconClass: "text-destructive",
  },
  EXPIRED: {
    title: "Reservation Expired",
    Icon: TimerOff,
    containerClass:
      "border-border bg-secondary/60 dark:border-border dark:bg-secondary/40",
    iconClass: "text-muted-foreground",
  },
}

export default function BookingResultPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { loadBookingIntoCart } = useBookingStore()

  const [booking, setBooking] = React.useState<BookingResponse | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [notFoundError, setNotFoundError] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [isPaying, setIsPaying] = React.useState(false)
  const [paymentError, setPaymentError] = React.useState<string | null>(null)

  const fetchBooking = React.useCallback(async () => {
    setIsLoading(true)
    setNotFoundError(false)
    setLoadError(null)
    try {
      const data = await getBookingById(params.id)
      setBooking(data)
    } catch (error) {
      if (error instanceof ApiClientError && error.isNotFound) {
        setNotFoundError(true)
      } else {
        setLoadError(
          error instanceof ApiClientError
            ? error.message
            : "Unable to retrieve booking details from the server."
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [params.id])

  React.useEffect(() => {
    void fetchBooking()
  }, [fetchBooking])

  async function handleSimulatePayment(outcome: PaymentSimulationOutcome) {
    if (!booking || isPaying) {
      return
    }

    setIsPaying(true)
    setPaymentError(null)

    try {
      await payBooking(booking.id, { outcome })
      // Retrieve authoritative booking state from backend after payment transition.
      const refreshed = await getBookingById(booking.id)
      setBooking(refreshed)
    } catch (error) {
      setPaymentError(
        error instanceof ApiClientError
          ? error.message
          : "Payment request failed. Please refresh to check the current booking status."
      )
      // Refresh authoritative state without assuming the transition succeeded.
      try {
        const refreshed = await getBookingById(booking.id)
        setBooking(refreshed)
      } catch {
        // Keep existing displayed booking if refresh also fails.
      }
    } finally {
      setIsPaying(false)
    }
  }

  function handleRetryCheckout() {
    if (!booking) {
      return
    }
    loadBookingIntoCart(booking)
    const slugQuery = booking.event?.slug
      ? `?event=${encodeURIComponent(booking.event.slug)}`
      : ""
    router.push(`/checkout${slugQuery}`)
  }

  if (isLoading) {
    return (
      <div
        className="container mx-auto py-10 lg:py-12"
        aria-busy="true"
        aria-label="Loading booking details"
      >
        <Skeleton className="h-4 w-24" />

        {/* Status Header Banner Skeleton */}
        <div className="mt-5 rounded-xl border border-border bg-card p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <Skeleton className="mt-0.5 size-6 shrink-0 rounded-full" />
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Skeleton className="h-7 w-56" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <Skeleton className="h-4 w-96 max-w-full" />
                <Skeleton className="h-3.5 w-60" />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-background px-4 py-2.5 sm:text-right">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-5 w-36" />
            </div>
          </div>
        </div>

        {/* Details Grid Skeleton */}
        <div className="mt-6 grid gap-6 md:grid-cols-12">
          <Card className="md:col-span-7">
            <CardHeader>
              <Skeleton className="h-5 w-36" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-border rounded-lg border border-border">
                {[0, 1].map((index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-4 w-14" />
                </div>
                <Separator />
                <div className="flex justify-between pt-1">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-6 w-24" />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6 md:col-span-5">
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-28" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-44" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-40" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-52" />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="container mx-auto py-16 text-center">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12">
            <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Unable to Load Booking
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {loadError}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                type="button"
                onClick={() => void fetchBooking()}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Retry</span>
              </Button>
              <Link
                href="/bookings"
                className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                View My Bookings
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (notFoundError || !booking) {
    return (
      <div className="container mx-auto py-16 text-center">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Ticket className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Booking not found
            </h1>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              We couldn&apos;t locate a booking matching ID{" "}
              <span className="font-mono text-foreground">{params.id}</span>.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/bookings"
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                View My Bookings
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

  const banner = STATUS_BANNER[booking.status]
  const BannerIcon = banner.Icon
  const totalTickets = booking.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  )
  const eventDate = booking.event
    ? formatEventDateParts(booking.event.startDate)
    : null
  const expiresAtFormatted = formatTimestamp(booking.expiresAt)

  return (
    <div className="container mx-auto py-10 lg:py-12">
      <Link
        href="/bookings"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>All bookings</span>
      </Link>

      {/* Status Header Banner */}
      <div
        className={cn(
          "mt-5 rounded-xl border p-6 sm:p-7",
          banner.containerClass
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <BannerIcon
              className={cn("mt-0.5 size-6 shrink-0", banner.iconClass)}
              aria-hidden="true"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
                  {banner.title}
                </h1>
                <BookingStatusBadge status={booking.status} />
              </div>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-foreground/80">
                {getBookingStatusNote(booking.status)}
              </p>
              {booking.status === "PENDING" && expiresAtFormatted && (
                <p className="mt-2 font-mono text-xs text-muted-foreground">
                  Reservation hold expires: {expiresAtFormatted}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-background/85 px-4 py-2.5 sm:text-right">
            <p className="text-xs text-muted-foreground">Booking reference</p>
            <p className="font-mono text-base font-semibold tracking-tight text-foreground">
              {booking.bookingReference}
            </p>
          </div>
        </div>

        {paymentError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{paymentError}</span>
          </div>
        )}

        {/* Contextual actions for Failed or Expired */}
        {(booking.status === "FAILED" || booking.status === "EXPIRED") && (
          <div className="mt-5 flex flex-wrap gap-3 border-t border-border/60 pt-4">
            <Button
              type="button"
              onClick={handleRetryCheckout}
              className="bg-brand text-brand-foreground hover:bg-brand/90"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Retry Checkout with These Tickets</span>
            </Button>
          </div>
        )}

        {/* Payment simulation controls for Pending */}
        {booking.status === "PENDING" && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-amber-600/20 pt-4">
            <Button
              type="button"
              disabled={isPaying}
              onClick={() => void handleSimulatePayment("SUCCESS")}
            >
              {isPaying ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              )}
              <span>Simulate Payment Confirmed</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPaying}
              onClick={() => void handleSimulatePayment("FAILURE")}
            >
              <XCircle className="size-4" aria-hidden="true" />
              <span>Simulate Payment Failed</span>
            </Button>
          </div>
        )}
      </div>

      {/* Details Grid */}
      <div className="mt-6 grid gap-6 md:grid-cols-12">
        {/* Selected Tickets & Authoritative Server Total */}
        <Card className="md:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Ticket Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y divide-border rounded-lg border border-border">
              {booking.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {item.ticketTypeName}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground tabular-nums">
                      {item.quantity} × {formatExactCurrency(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatExactCurrency(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>
                  Subtotal ({totalTickets}{" "}
                  {totalTickets === 1 ? "ticket" : "tickets"})
                </span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatExactCurrency(booking.totalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Box office fee</span>
                <span className="font-mono tabular-nums text-foreground">
                  {formatExactCurrency(0)}
                </span>
              </div>
              <Separator />
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-base font-semibold text-foreground">
                  Total Amount
                </span>
                <span className="font-mono text-xl font-semibold text-foreground tabular-nums">
                  {formatExactCurrency(booking.totalAmount)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Event & Customer Info */}
        <div className="space-y-6 md:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <p className="font-semibold text-foreground">
                {booking.event?.title ?? "Concert Reservation"}
              </p>
              {eventDate && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {eventDate.dayOfWeek}, {eventDate.displayDate} at{" "}
                    {eventDate.showTime}
                  </span>
                </p>
              )}
              {booking.event && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {booking.event.venue}, {booking.event.location}
                  </span>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Attendee Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <p className="flex items-center gap-2 text-foreground">
                <User
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>{booking.customerName}</span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span className="break-all">{booking.customerEmail}</span>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Navigation Actions */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <div className="flex flex-wrap gap-3">
          <Link
            href="/bookings"
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            View My Bookings
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            Return Home
          </Link>
        </div>

        <Link
          href={booking.event ? `/events/${booking.event.slug}` : "/"}
          className="text-sm font-medium text-brand transition-opacity hover:opacity-80"
        >
          Book more tickets
        </Link>
      </div>
    </div>
  )
}
