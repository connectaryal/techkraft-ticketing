"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, Calendar, MapPin, ShieldCheck, Ticket } from "lucide-react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Separator } from "@workspace/ui/components/separator"
import type { LiveConcertEvent } from "@/lib/event-adapter"
import { formatExactCurrency } from "@/lib/formatters"

interface BookingSummaryProps {
  event: LiveConcertEvent
  quantities: Record<string, number>
  showCheckoutAction?: boolean
  footerSlot?: React.ReactNode
}

export function BookingSummary({
  event,
  quantities,
  showCheckoutAction = false,
  footerSlot,
}: BookingSummaryProps) {
  const items = event.tiers
    .filter((tier) => (quantities[tier.ticketTypeId] ?? 0) > 0)
    .map((tier) => ({
      ticketTypeId: tier.ticketTypeId,
      tierName: tier.name,
      unitPriceCents: tier.priceCents,
      quantity: quantities[tier.ticketTypeId] ?? 0,
    }))

  const totalTickets = items.reduce((sum, item) => sum + item.quantity, 0)
  const estimatedSubtotalCents = items.reduce(
    (sum, item) => sum + item.unitPriceCents * item.quantity,
    0
  )

  return (
    <Card className="sticky top-24">
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Booking Summary</CardTitle>
        <div className="space-y-1 pt-1 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">{event.title}</p>
          <p className="flex items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {event.dayOfWeek}, {event.displayDate} at {event.showTime}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {event.venueName}, {event.city}
            </span>
          </p>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <Separator />

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-7 text-center">
            <Ticket
              className="size-6 text-muted-foreground/70"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-medium text-foreground">
              No tickets selected yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose one or more ticket tiers to preview your order.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.ticketTypeId}
                className="flex items-start justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{item.tierName}</p>
                  <p className="font-mono text-xs text-muted-foreground tabular-nums">
                    {item.quantity} × {formatExactCurrency(item.unitPriceCents)}
                  </p>
                </div>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {formatExactCurrency(item.unitPriceCents * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        )}

        <Separator />

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>
              Estimated subtotal ({totalTickets}{" "}
              {totalTickets === 1 ? "ticket" : "tickets"})
            </span>
            <span className="font-mono tabular-nums text-foreground">
              {formatExactCurrency(estimatedSubtotalCents)}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Box office fee</span>
            <span className="font-mono tabular-nums text-foreground">
              {formatExactCurrency(0)}
            </span>
          </div>
          <Separator className="my-2" />
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-base font-semibold text-foreground">
              Estimated Total
            </span>
            <span className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatExactCurrency(estimatedSubtotalCents)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Final total is calculated and locked by the box-office server when
            you place your reservation.
          </p>
        </div>

        {showCheckoutAction && (
          <div className="pt-1">
            {totalTickets > 0 ? (
              <Link
                href={`/checkout?event=${encodeURIComponent(event.slug)}`}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Continue to Checkout</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-muted px-4 text-sm font-medium text-muted-foreground"
              >
                <span>Select Tickets to Continue</span>
              </button>
            )}
          </div>
        )}

        {footerSlot}

        <div className="flex items-start gap-2 rounded-lg bg-secondary/70 p-3 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-foreground/70"
            aria-hidden="true"
          />
          <span>
            Direct box-office allocation. Selected seats are verified and
            atomically reserved on the server during checkout.
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
