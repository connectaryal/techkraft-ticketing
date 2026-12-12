"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { VenueZoneMap } from "@/components/tickets/venue-zone-map"
import { TicketTierCard } from "@/components/tickets/ticket-tier-card"
import { BookingSummary } from "@/components/bookings/booking-summary"
import { useBookingStore } from "@/lib/booking-store"
import { ticketTierIdSchema, type ConcertEvent } from "@workspace/shared"

interface EventTicketSelectorProps {
  event: ConcertEvent
  initialTier?: string
}

export function EventTicketSelector({
  event,
  initialTier,
}: EventTicketSelectorProps) {
  const {
    isHydrated,
    quantities,
    totalSelectedTickets,
    toggleTier,
    incrementTier,
    decrementTier,
    clearCart,
    getRemainingForTier,
    getMaxSelectableForTier,
  } = useBookingStore()

  const preselectedRef = React.useRef(false)

  React.useEffect(() => {
    if (!isHydrated || preselectedRef.current) {
      return
    }
    const parsedTier = ticketTierIdSchema.safeParse(initialTier)
    if (parsedTier.success && totalSelectedTickets === 0) {
      preselectedRef.current = true
      incrementTier(parsedTier.data)
    }
  }, [incrementTier, initialTier, isHydrated, totalSelectedTickets])

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
              Select Venue Zones
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Click a section on the hall map to toggle it, then adjust your
              ticket quantities below.
            </p>
          </div>

          {totalSelectedTickets > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearCart}
              className="text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Clear selection</span>
            </Button>
          )}
        </div>

        <VenueZoneMap
          event={event}
          quantities={quantities}
          onToggleTier={toggleTier}
          getRemainingForTier={getRemainingForTier}
        />

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Ticket Quantities &amp; Section Details
          </h3>
          <div className="space-y-3">
            {event.tiers.map((tier) => (
              <TicketTierCard
                key={tier.id}
                tier={tier}
                quantity={quantities[tier.id] ?? 0}
                remaining={getRemainingForTier(event.slug, tier.id)}
                maxSelectable={getMaxSelectableForTier(event.slug, tier.id)}
                onIncrement={() => incrementTier(tier.id)}
                onDecrement={() => decrementTier(tier.id)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 xl:col-span-4">
        <BookingSummary
          event={event}
          quantities={quantities}
          showCheckoutAction
        />
      </div>
    </div>
  )
}
