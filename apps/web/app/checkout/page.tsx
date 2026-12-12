"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Minus,
  Plus,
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
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import { BookingSummary } from "@/components/bookings/booking-summary"
import { useBookingStore } from "@/lib/booking-store"
import {
  DEFAULT_EVENT_SLUG,
  formatCurrency,
  formatExactCurrency,
  getEventBySlug,
  getFeaturedEvent,
} from "@/lib/mock-data"
import type {
  BookingStatus,
  CustomerInfo,
  CustomerValidationErrors,
} from "@workspace/shared"
import {
  hasValidationErrors,
  validateCustomerInfo,
} from "@/lib/validation"

const OUTCOME_OPTIONS: {
  value: BookingStatus
  label: string
  description: string
  Icon: typeof CheckCircle2
}[] = [
  {
    value: "CONFIRMED",
    label: "Confirm Payment",
    description: "Simulate an approved payment and instant ticket confirmation.",
    Icon: CheckCircle2,
  },
  {
    value: "PENDING",
    label: "Pending Confirmation",
    description: "Simulate an order awaiting asynchronous bank verification.",
    Icon: Clock,
  },
  {
    value: "FAILED",
    label: "Simulate Failure",
    description: "Simulate a declined payment where reserved seats are released.",
    Icon: XCircle,
  },
]

export default function CheckoutPage() {
  const router = useRouter()
  const {
    isHydrated,
    activeEventSlug,
    quantities,
    totalSelectedTickets,
    incrementTier,
    decrementTier,
    setQuantity,
    getRemainingForTier,
    getMaxSelectableForTier,
    submitBooking,
  } = useBookingStore()

  const event = getEventBySlug(activeEventSlug) ?? getFeaturedEvent()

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
    React.useState<BookingStatus>("CONFIRMED")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [formBannerError, setFormBannerError] = React.useState<string | null>(
    null
  )
  const submitTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current)
      }
    }
  }, [])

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

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (totalSelectedTickets === 0) {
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

    setIsSubmitting(true)
    setFormBannerError(null)

    submitTimerRef.current = window.setTimeout(() => {
      const booking = submitBooking({
        eventSlug: event.slug,
        customer,
        simulatedOutcome,
      })

      if (!booking) {
        setIsSubmitting(false)
        setFormBannerError(
          "Selected tickets exceed current availability. Please adjust your quantities."
        )
        return
      }

      router.push(`/booking/${booking.id}`)
    }, 550)
  }

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-48" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Skeleton className="h-56 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        </div>
      </div>
    )
  }

  const selectedTiers = event.tiers.filter(
    (tier) => (quantities[tier.id] ?? 0) > 0
  )
  const unselectedTiers = event.tiers.filter(
    (tier) => (quantities[tier.id] ?? 0) === 0
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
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

      {totalSelectedTickets === 0 ? (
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
              href={`/events/${DEFAULT_EVENT_SLUG}`}
              className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
            >
              Browse Ticket Categories
            </Link>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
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
                      const qty = quantities[tier.id] ?? 0
                      const remaining = getRemainingForTier(event.slug, tier.id)
                      const maxSelectable = getMaxSelectableForTier(
                        event.slug,
                        tier.id
                      )

                      return (
                        <div
                          key={tier.id}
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
                              each ({remaining} remaining)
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
                                onClick={() => decrementTier(tier.id)}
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
                                onClick={() => incrementTier(tier.id)}
                                disabled={qty >= maxSelectable}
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
                              onClick={() => setQuantity(tier.id, 0)}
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
                        const remaining = getRemainingForTier(
                          event.slug,
                          tier.id
                        )
                        return (
                          <Button
                            key={tier.id}
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={remaining <= 0}
                            onClick={() => incrementTier(tier.id)}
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
                    No real card is charged. Choose the simulated payment result
                    to preview the corresponding booking state.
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
                quantities={quantities}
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
