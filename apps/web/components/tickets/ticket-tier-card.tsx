"use client"

import { Check, Minus, Plus } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { formatCurrency } from "@/lib/formatters"
import type { LiveTicketTier } from "@/lib/event-adapter"

interface TicketTierCardProps {
  tier: LiveTicketTier
  quantity: number
  remaining: number
  maxSelectable: number
  onIncrement: () => void
  onDecrement: () => void
  compact?: boolean
}

export function TicketTierCard({
  tier,
  quantity,
  remaining,
  maxSelectable,
  onIncrement,
  onDecrement,
  compact = false,
}: TicketTierCardProps) {
  const isSoldOut = remaining <= 0
  const isLowStock = remaining > 0 && remaining <= 25
  const isSelected = quantity > 0
  const atLimit = quantity >= maxSelectable

  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-5 transition-colors sm:p-6",
        isSelected
          ? "border-brand/70 bg-card"
          : "border-border hover:border-foreground/25",
        isSoldOut && "opacity-65"
      )}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {tier.name}
            </h3>
            <span className="text-sm text-muted-foreground">
              {tier.sectionLabel}
            </span>
            {isSoldOut ? (
              <Badge variant="destructive">Sold out</Badge>
            ) : isLowStock ? (
              <Badge variant="warning">
                <span className="font-mono tabular-nums">{remaining}</span> left
              </Badge>
            ) : (
              <Badge variant="secondary">
                <span className="font-mono tabular-nums">{remaining}</span>{" "}
                available
              </Badge>
            )}
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            {tier.description}
          </p>

          {!compact && (
            <ul className="grid gap-1.5 pt-1 text-sm text-foreground/85 sm:grid-cols-2">
              {tier.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:items-end sm:justify-start sm:border-t-0 sm:pt-0">
          <div className="sm:text-right">
            <div className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatCurrency(tier.priceCents)}
            </div>
            <p className="text-xs text-muted-foreground">per ticket</p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-1"
              role="group"
              aria-label={`${tier.name} ticket quantity`}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onDecrement}
                disabled={quantity <= 0}
                aria-label={`Decrease ${tier.name} quantity`}
              >
                <Minus className="size-3.5" aria-hidden="true" />
              </Button>

              <span
                className="w-9 text-center font-mono text-sm font-semibold tabular-nums text-foreground"
                aria-live="polite"
              >
                {quantity}
              </span>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onIncrement}
                disabled={isSoldOut || atLimit}
                aria-label={`Increase ${tier.name} quantity`}
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </Button>
            </div>

            {atLimit && !isSoldOut && (
              <span className="text-xs text-muted-foreground">
                Max {maxSelectable} per order
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
