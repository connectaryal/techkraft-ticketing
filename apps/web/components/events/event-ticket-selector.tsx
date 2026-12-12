"use client"

import * as React from "react"
import { RotateCcw } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { VenueZoneMap } from "@/components/tickets/venue-zone-map"
import { TicketTierCard } from "@/components/tickets/ticket-tier-card"
import { BookingSummary } from "@/components/bookings/booking-summary"
import { useBookingStore } from "@/lib/booking-store"
import type { LiveConcertEvent, LiveTicketTier } from "@/lib/event-adapter"

interface EventTicketSelectorProps {
  event: LiveConcertEvent
  initialTier?: string
}

export function EventTicketSelector({
  event,
  initialTier,
}: EventTicketSelectorProps) {
  const {
    isHydrated,
    activeEventId,
    quantities,
    setActiveEvent,
    toggleTier,
    incrementTier,
    decrementTier,
    clearCart,
  } = useBookingStore()

  const eventRef = React.useMemo(
    () => ({ id: event.id, slug: event.slug }),
    [event.id, event.slug]
  )

  // Only show quantities belonging to this event.
  const eventQuantities = React.useMemo(() => {
    if (activeEventId && activeEventId !== event.id) {
      return {}
    }
    return quantities
  }, [activeEventId, event.id, quantities])

  const eventSelectedTickets = React.useMemo(
    () =>
      event.tiers.reduce(
        (sum, tier) => sum + (eventQuantities[tier.ticketTypeId] ?? 0),
        0
      ),
    [event.tiers, eventQuantities]
  )

  const preselectedRef = React.useRef(false)

  React.useEffect(() => {
    if (!isHydrated) {
      return
    }
    if (!activeEventId) {
      setActiveEvent(eventRef)
    }
  }, [activeEventId, eventRef, isHydrated, setActiveEvent])

  React.useEffect(() => {
    if (!isHydrated || preselectedRef.current || !initialTier) {
      return
    }
    const matchingTier = event.tiers.find(
      (tier) =>
        tier.ticketTypeId === initialTier || tier.zoneId === initialTier
    )
    if (matchingTier && eventSelectedTickets === 0) {
      const maxAllowed = Math.min(
        matchingTier.maxPerOrder,
        matchingTier.remaining
      )
      if (maxAllowed > 0) {
        preselectedRef.current = true
        incrementTier(matchingTier.ticketTypeId, maxAllowed, eventRef)
      }
    }
  }, [
    event.tiers,
    eventRef,
    eventSelectedTickets,
    incrementTier,
    initialTier,
    isHydrated,
  ])

  function getMaxSelectable(tier: LiveTicketTier): number {
    return Math.min(tier.maxPerOrder, tier.remaining)
  }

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

          {eventSelectedTickets > 0 && (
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
          quantities={eventQuantities}
          onToggleTier={(tier) =>
            toggleTier(tier.ticketTypeId, getMaxSelectable(tier), eventRef)
          }
        />

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Ticket Quantities &amp; Section Details
          </h3>
          <div className="space-y-3">
            {event.tiers.map((tier) => {
              const maxSelectable = getMaxSelectable(tier)
              return (
                <TicketTierCard
                  key={tier.ticketTypeId}
                  tier={tier}
                  quantity={eventQuantities[tier.ticketTypeId] ?? 0}
                  remaining={tier.remaining}
                  maxSelectable={maxSelectable}
                  onIncrement={() =>
                    incrementTier(tier.ticketTypeId, maxSelectable, eventRef)
                  }
                  onDecrement={() => decrementTier(tier.ticketTypeId)}
                />
              )
            })}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 xl:col-span-4">
        <BookingSummary
          event={event}
          quantities={eventQuantities}
          showCheckoutAction
        />
      </div>
    </div>
  )
}
