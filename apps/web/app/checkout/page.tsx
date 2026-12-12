"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Ticket,
  Trash2,
  XCircle,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Separator } from "@workspace/ui/components/separator"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import type {
  CreateBookingInput,
  CustomerInfo,
  CustomerValidationErrors,
} from "@workspace/shared"
import { BookingSummary } from "@/components/bookings/booking-summary"
import {
  ApiClientError,
  createBooking,
  getEventBySlug,
  getEvents,
  payBooking,
} from "@/lib/api-client"
import { useBookingStore } from "@/lib/booking-store"
import { adaptEventDetail, type LiveConcertEvent } from "@/lib/event-adapter"
import { formatCurrency, formatExactCurrency } from "@/lib/formatters"
import {
  buildBookingAttemptFingerprint,
  generateIdempotencyKey,
} from "@/lib/idempotency"
import {
  hasValidationErrors,
  validateCustomerInfo,
} from "@/lib/validation"

type CheckoutOutcomeChoice = "CONFIRMED" | "PENDING" | "FAILED"

const OUTCOME_OPTIONS: {
  value: CheckoutOutcomeChoice
  label: string
  description: string
  Icon: typeof CheckCircle2
}[] = [
  {
    value: "CONFIRMED",
    label: "Confirm Payment",
    description: "Create reservation and immediately simulate payment success.",
    Icon: CheckCircle2,
  },
  {
    value: "PENDING",
    label: "Reserve & Pay Later",
    description:
      "Create a timed PENDING hold and complete payment on the booking page.",
    Icon: Clock,
  },
  {
    value: "FAILED",
    label: "Simulate Failure",
    description:
      "Create reservation and simulate a declined payment that releases seats.",
    Icon: XCircle,
  },
]

function CheckoutLoadingSkeleton() {
  return (
    <div
      className="container mx-auto py-10 lg:py-12"
      aria-busy="true"
      aria-label="Loading checkout"
    >
      <div className="mb-8 space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {/* Selected Tickets Card Skeleton */}
          <Card>
            <CardHeader className="space-y-2">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-72 max-w-full" />
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border rounded-lg border border-border">
                {[0, 1].map((index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3.5 w-56" />
                    </div>
                    <div className="flex items-center gap-4">
                      <Skeleton className="h-8 w-24 rounded-lg" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Attendee Details Card Skeleton */}
          <Card>
            <CardHeader className="space-y-2">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Simulation Card Skeleton */}
          <Card>
            <CardHeader className="space-y-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3.5 w-80 max-w-full" />
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="space-y-2 rounded-lg border border-border p-3.5"
                  >
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Summary Sidebar Skeleton */}
        <div className="lg:col-span-5 xl:col-span-4">
          <Card>
            <CardHeader className="space-y-2.5 pb-4">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-4 w-52" />
              <Skeleton className="h-3.5 w-44" />
            </CardHeader>
            <CardContent className="space-y-5">
              <Separator />
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
              <Separator />
              <div className="space-y-2.5">
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-6 w-20" />
                </div>
              </div>
              <Skeleton className="h-11 w-full rounded-lg" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function CheckoutContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const querySlug = searchParams.get("event")

  const {
    isHydrated,
    activeEventSlug,
    quantities,
    setActiveEvent,
    incrementTier,
    decrementTier,
    setQuantity,
    clearCart,
  } = useBookingStore()

  const [event, setEvent] = React.useState<LiveConcertEvent | null>(null)
  const [isLoadingEvent, setIsLoadingEvent] = React.useState(true)
  const [eventLoadError, setEventLoadError] = React.useState<string | null>(
    null
  )

  const [customer, setCustomer] = React.useState<CustomerInfo>({
    fullName: "",
    email: "",
    phone: "",
  })
  const [errors, setErrors] = React.useState<CustomerValidationErrors>({})
  const [touched, setTouched] = React.useState<
    Partial<Record<keyof CustomerInfo, boolean>>
  >({})
  const [simulatedOutcome, setSimulatedOutcome] =
    React.useState<CheckoutOutcomeChoice>("CONFIRMED")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [formBannerError, setFormBannerError] = React.useState<string | null>(
    null
  )

  const inFlightRef = React.useRef(false)
  const idempotencyAttemptRef = React.useRef<{
    fingerprint: string
    key: string
  } | null>(null)

  const targetSlug = querySlug || activeEventSlug

  const fetchLiveEvent = React.useCallback(async () => {
    setIsLoadingEvent(true)
    setEventLoadError(null)
    try {
      let resolvedSlug = targetSlug
      if (!resolvedSlug) {
        const events = await getEvents()
        resolvedSlug = events[0]?.slug ?? null
      }
      if (!resolvedSlug) {
        setEvent(null)
        return
      }
      const detail = await getEventBySlug(resolvedSlug)
      const adapted = adaptEventDetail(detail)
      setEvent(adapted)
      setActiveEvent({ id: adapted.id, slug: adapted.slug })
    } catch (error) {
      setEventLoadError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to load live event availability for checkout."
      )
    } finally {
      setIsLoadingEvent(false)
    }
  }, [setActiveEvent, targetSlug])

  React.useEffect(() => {
    if (!isHydrated) {
      return
    }
    void fetchLiveEvent()
  }, [fetchLiveEvent, isHydrated])

  function handleFieldChange(field: keyof CustomerInfo, value: string) {
    const nextCustomer = { ...customer, [field]: value }
    setCustomer(nextCustomer)
    setFormBannerError(null)
    if (touched[field]) {
      const nextErrors = validateCustomerInfo(nextCustomer)
      setErrors((prev) => ({ ...prev, [field]: nextErrors[field] }))
    }
  }

  function handleFieldBlur(field: keyof CustomerInfo) {
    setTouched((prev) => ({ ...prev, [field]: true }))
    const nextErrors = validateCustomerInfo(customer)
    setErrors((prev) => ({ ...prev, [field]: nextErrors[field] }))
  }

  const eventQuantities = React.useMemo(() => {
    if (!event) {
      return {}
    }
    const filtered: Record<string, number> = {}
    for (const tier of event.tiers) {
      const qty = quantities[tier.ticketTypeId] ?? 0
      if (qty > 0) {
        filtered[tier.ticketTypeId] = qty
      }
    }
    return filtered
  }, [event, quantities])

  const selectedTiers = React.useMemo(
    () =>
      event
        ? event.tiers.filter(
            (tier) => (eventQuantities[tier.ticketTypeId] ?? 0) > 0
          )
        : [],
    [event, eventQuantities]
  )

  const unselectedTiers = React.useMemo(
    () =>
      event
        ? event.tiers.filter(
            (tier) => (eventQuantities[tier.ticketTypeId] ?? 0) === 0
          )
        : [],
    [event, eventQuantities]
  )

  const totalSelectedForEvent = React.useMemo(
    () =>
      selectedTiers.reduce(
        (sum, tier) => sum + (eventQuantities[tier.ticketTypeId] ?? 0),
        0
      ),
    [eventQuantities, selectedTiers]
  )

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (inFlightRef.current || isSubmitting) {
      return
    }

    if (!event || totalSelectedForEvent === 0) {
      setFormBannerError("Add at least one ticket before placing a booking.")
      return
    }

    const validationErrors = validateCustomerInfo(customer)
    setErrors(validationErrors)
    setTouched({ fullName: true, email: true, phone: true })

    if (hasValidationErrors(validationErrors)) {
      setFormBannerError("Please correct the highlighted customer details.")
      return
    }

    const payload: CreateBookingInput = {
      eventId: event.id,
      customerName: customer.fullName.trim(),
      customerEmail: customer.email.trim().toLowerCase(),
      items: selectedTiers.map((tier) => ({
        ticketTypeId: tier.ticketTypeId,
        quantity: eventQuantities[tier.ticketTypeId] ?? 0,
      })),
    }

    // Reuse the same idempotency key when retrying the exact same logical attempt;
    // generate a new key whenever the payload changes or after a completed booking.
    const fingerprint = buildBookingAttemptFingerprint(payload)
    let idempotencyKey: string
    if (idempotencyAttemptRef.current?.fingerprint === fingerprint) {
      idempotencyKey = idempotencyAttemptRef.current.key
    } else {
      idempotencyKey = generateIdempotencyKey()
      idempotencyAttemptRef.current = { fingerprint, key: idempotencyKey }
    }

    inFlightRef.current = true
    setIsSubmitting(true)
    setFormBannerError(null)

    try {
      const createdBooking = await createBooking(payload, idempotencyKey)

      // Clear attempt key once the booking has been created on the server.
      idempotencyAttemptRef.current = null

      if (simulatedOutcome === "CONFIRMED") {
        try {
          await payBooking(createdBooking.id, { outcome: "SUCCESS" })
        } catch {
          // Booking is already created as PENDING; route to booking details so the
          // user sees the authoritative backend state and can retry payment.
        }
        clearCart()
      } else if (simulatedOutcome === "FAILED") {
        try {
          await payBooking(createdBooking.id, { outcome: "FAILURE" })
        } catch {
          // Route to booking details to inspect authoritative backend state.
        }
      } else {
        clearCart()
      }

      router.push(`/booking/${createdBooking.id}`)
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormBannerError(error.messages.join(" "))
        // Refresh live availability if inventory changed or request conflicted.
        if (error.isConflict) {
          idempotencyAttemptRef.current = null
          void fetchLiveEvent()
        }
      } else {
        setFormBannerError(
          "An unexpected error occurred while placing your booking. Please try again."
        )
      }
    } finally {
      inFlightRef.current = false
      setIsSubmitting(false)
    }
  }

  if (!isHydrated || isLoadingEvent) {
    return <CheckoutLoadingSkeleton />
  }

  if (eventLoadError || !event) {
    return (
      <div className="container mx-auto py-16">
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Unable to Load Checkout
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {eventLoadError ??
                "No concert is currently available for checkout."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button
                type="button"
                onClick={() => void fetchLiveEvent()}
                className="bg-brand text-brand-foreground hover:bg-brand/90"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Retry</span>
              </Button>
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

  const eventRef = { id: event.id, slug: event.slug }

  return (
    <div className="container mx-auto py-10 lg:py-12">
      <div className="mb-8 space-y-3">
        <Link
          href={`/events/${event.slug}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to ticket selection</span>
        </Link>

        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review your tickets, enter attendee details, and complete your
            reservation.
          </p>
        </div>
      </div>

      {totalSelectedForEvent === 0 ? (
        <Card className="mx-auto max-w-xl">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Ticket className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              Your ticket bag is empty
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
              Select VIP, Front Row, or General Admission seats for{" "}
              {event.title} before proceeding to checkout.
            </p>
            <Link
              href={`/events/${event.slug}`}
              className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
            >
              Browse Ticket Categories
            </Link>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7 xl:col-span-8">
              {/* Editable Selected Tickets */}
              <Card>
                <CardHeader>
                  <CardTitle>Selected Tickets</CardTitle>
                  <CardDescription>
                    Adjust quantities or add another section before confirming.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {selectedTiers.map((tier) => {
                      const qty = eventQuantities[tier.ticketTypeId] ?? 0
                      const maxSelectable = Math.min(
                        tier.maxPerOrder,
                        tier.remaining
                      )

                      return (
                        <div
                          key={tier.ticketTypeId}
                          className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">
                              {tier.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {tier.sectionLabel} —{" "}
                              <span className="font-mono tabular-nums">
                                {formatCurrency(tier.priceCents)}
                              </span>{" "}
                              each ({tier.remaining} remaining)
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-4 sm:justify-end">
                            <div
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-0.5"
                              role="group"
                              aria-label={`Edit ${tier.name} quantity`}
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => decrementTier(tier.ticketTypeId)}
                                disabled={isSubmitting}
                                aria-label={`Decrease ${tier.name} quantity`}
                              >
                                <Minus className="size-3" aria-hidden="true" />
                              </Button>
                              <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
                                {qty}
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() =>
                                  incrementTier(
                                    tier.ticketTypeId,
                                    maxSelectable,
                                    eventRef
                                  )
                                }
                                disabled={isSubmitting || qty >= maxSelectable}
                                aria-label={`Increase ${tier.name} quantity`}
                              >
                                <Plus className="size-3" aria-hidden="true" />
                              </Button>
                            </div>

                            <span className="w-20 text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                              {formatExactCurrency(tier.priceCents * qty)}
                            </span>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() =>
                                setQuantity(
                                  tier.ticketTypeId,
                                  0,
                                  maxSelectable,
                                  eventRef
                                )
                              }
                              disabled={isSubmitting}
                              aria-label={`Remove ${tier.name} tickets`}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {unselectedTiers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-xs text-muted-foreground">
                        Add another tier:
                      </span>
                      {unselectedTiers.map((tier) => {
                        const maxSelectable = Math.min(
                          tier.maxPerOrder,
                          tier.remaining
                        )
                        return (
                          <Button
                            key={tier.ticketTypeId}
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={isSubmitting || tier.remaining <= 0}
                            onClick={() =>
                              incrementTier(
                                tier.ticketTypeId,
                                maxSelectable,
                                eventRef
                              )
                            }
                          >
                            <Plus className="size-3" aria-hidden="true" />
                            <span>
                              {tier.name} ({formatCurrency(tier.priceCents)})
                            </span>
                          </Button>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Customer Information */}
              <Card>
                <CardHeader>
                  <CardTitle>Attendee Details</CardTitle>
                  <CardDescription>
                    Digital passes and gate instructions will be sent to this
                    contact.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {formBannerError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                    >
                      <AlertCircle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{formBannerError}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Jordan Taylor"
                      value={customer.fullName}
                      disabled={isSubmitting}
                      onChange={(e) =>
                        handleFieldChange("fullName", e.target.value)
                      }
                      onBlur={() => handleFieldBlur("fullName")}
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={
                        errors.fullName ? "fullName-error" : undefined
                      }
                    />
                    {errors.fullName && (
                      <p
                        id="fullName-error"
                        className="text-xs text-destructive"
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email address</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="jordan@example.com"
                        value={customer.email}
                        disabled={isSubmitting}
                        onChange={(e) =>
                          handleFieldChange("email", e.target.value)
                        }
                        onBlur={() => handleFieldBlur("email")}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? "email-error" : undefined
                        }
                      />
                      {errors.email && (
                        <p id="email-error" className="text-xs text-destructive">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone number</Label>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="+1 (206) 555-0199"
                        value={customer.phone}
                        disabled={isSubmitting}
                        onChange={(e) =>
                          handleFieldChange("phone", e.target.value)
                        }
                        onBlur={() => handleFieldBlur("phone")}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={
                          errors.phone ? "phone-error" : undefined
                        }
                      />
                      {errors.phone && (
                        <p id="phone-error" className="text-xs text-destructive">
                          {errors.phone}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Simulation */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard
                      className="size-4 text-brand"
                      aria-hidden="true"
                    />
                    <span>Payment Simulation</span>
                  </CardTitle>
                  <CardDescription>
                    No real card is charged. Reservations are created via the
                    backend and finalized using the simulated payment API.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <fieldset className="grid gap-3 sm:grid-cols-3">
                    <legend className="sr-only">
                      Simulated payment outcome
                    </legend>
                    {OUTCOME_OPTIONS.map((option) => {
                      const active = simulatedOutcome === option.value
                      const Icon = option.Icon
                      return (
                        <label
                          key={option.value}
                          className={cn(
                            "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card",
                            active
                              ? "border-brand bg-brand/5"
                              : "border-border hover:border-foreground/25"
                          )}
                        >
                          <input
                            type="radio"
                            name="simulatedOutcome"
                            value={option.value}
                            checked={active}
                            disabled={isSubmitting}
                            onChange={() => setSimulatedOutcome(option.value)}
                            className="sr-only"
                          />
                          <div className="flex items-center gap-2">
                            <Icon
                              className={cn(
                                "size-4 shrink-0",
                                active ? "text-brand" : "text-muted-foreground"
                              )}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-foreground">
                              {option.label}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {option.description}
                          </p>
                        </label>
                      )
                    })}
                  </fieldset>
                </CardContent>
              </Card>
            </div>

            {/* Order Summary + Place Booking */}
            <div className="lg:col-span-5 xl:col-span-4">
              <BookingSummary
                event={event}
                quantities={eventQuantities}
                footerSlot={
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-11 w-full bg-brand text-brand-foreground hover:bg-brand/90"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Processing Booking…</span>
                      </>
                    ) : (
                      <span>Place Booking</span>
                    )}
                  </Button>
                }
              />
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <React.Suspense fallback={<CheckoutLoadingSkeleton />}>
      <CheckoutContent />
    </React.Suspense>
  )
}
