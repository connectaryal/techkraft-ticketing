"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import type { ConcertEvent } from "@workspace/shared"
import { formatCurrency } from "@/lib/mock-data"
import { useBookingStore } from "@/lib/booking-store"

interface TicketTierPreviewGridProps {
  event: ConcertEvent
}

export function TicketTierPreviewGrid({ event }: TicketTierPreviewGridProps) {
  const { getRemainingForTier } = useBookingStore()

  return (
    <div className="mt-8 grid gap-5 md:grid-cols-3">
      {event.tiers.map((tier) => {
        const remaining = getRemainingForTier(event.slug, tier.id)
        const isSoldOut = remaining <= 0

        return (
          <div
            key={tier.id}
            className="flex flex-col justify-between rounded-xl border border-border bg-card p-6 transition-colors hover:border-foreground/25"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">
                    {tier.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {tier.sectionLabel}
                  </p>
                </div>
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatCurrency(tier.priceCents)}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                {tier.description}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              {isSoldOut ? (
                <Badge variant="destructive">Sold out</Badge>
              ) : (
                <Badge variant={remaining <= 25 ? "warning" : "secondary"}>
                  <span className="font-mono tabular-nums">{remaining}</span>{" "}
                  remaining
                </Badge>
              )}

              <Link
                href={`/events/${event.slug}?tier=${tier.id}`}
                className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-foreground transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{isSoldOut ? "View hall" : "Select"}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )
      })}
    </div>
  )
}
