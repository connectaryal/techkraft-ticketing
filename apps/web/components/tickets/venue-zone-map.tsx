"use client"

import { useMemo, useState } from "react"
import { Check, Sparkles } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"
import { formatCurrency } from "@/lib/mock-data"
import type { ConcertEvent, TicketQuantities, TicketTierId } from "@workspace/shared"

interface VenueZoneMapProps {
  event: ConcertEvent
  quantities: TicketQuantities
  onToggleTier: (tierId: TicketTierId) => void
  getRemainingForTier: (eventSlug: string, tierId: TicketTierId) => number
}

interface ZoneGeometry {
  tierId: TicketTierId
  path: string
  guideLines: string[]
  labelX: number
  labelY: number
  badgeY: number
  isVip?: boolean
}

const ZONE_GEOMETRIES: ZoneGeometry[] = [
  {
    tierId: "front-row",
    path: "M 164 96 Q 380 144 596 96 L 626 168 Q 380 222 134 168 Z",
    guideLines: [
      "M 176 116 Q 380 164 584 116",
      "M 162 138 Q 380 188 598 138",
      "M 148 158 Q 380 210 612 158",
    ],
    labelX: 380,
    labelY: 160,
    badgeY: 137,
  },
  {
    tierId: "general-admission",
    path: "M 122 184 Q 380 240 638 184 L 686 306 Q 380 376 74 306 Z",
    guideLines: [
      "M 140 218 Q 380 276 620 218",
      "M 118 256 Q 380 318 642 256",
      "M 96 290 Q 380 356 664 290",
    ],
    labelX: 380,
    labelY: 274,
    badgeY: 238,
  },
  {
    tierId: "vip",
    path: "M 70 334 Q 380 404 690 334 L 716 408 Q 380 482 44 408 Z",
    guideLines: [
      "M 180 364 L 164 430",
      "M 280 382 L 270 450",
      "M 480 382 L 490 450",
      "M 580 364 L 596 430",
    ],
    labelX: 380,
    labelY: 408,
    badgeY: 385,
    isVip: true,
  },
]

export function VenueZoneMap({
  event,
  quantities,
  onToggleTier,
  getRemainingForTier,
}: VenueZoneMapProps) {
  const [hoveredTierId, setHoveredTierId] = useState<TicketTierId | null>(
    null
  )

  const tiersById = useMemo(
    () => new Map(event.tiers.map((tier) => [tier.id, tier])),
    [event.tiers]
  )

  const activePreviewTier = hoveredTierId
    ? tiersById.get(hoveredTierId)
    : undefined

  function handleKeyDown(
    eventKey: React.KeyboardEvent<SVGGElement>,
    tierId: TicketTierId,
    disabled: boolean
  ) {
    if (disabled) {
      return
    }
    if (eventKey.key === "Enter" || eventKey.key === " ") {
      eventKey.preventDefault()
      onToggleTier(tierId)
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {/* Top Architectural Header & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block size-3 rounded-xs border border-foreground/25 bg-secondary"
              aria-hidden="true"
            />
            <span>Available</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block size-3 rounded-xs border border-amber-500/70 bg-amber-500/20"
              aria-hidden="true"
            />
            <span>VIP Mezzanine</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block size-3 rounded-xs bg-brand"
              aria-hidden="true"
            />
            <span>Selected</span>
          </span>
        </div>

        <span className="text-xs text-muted-foreground">
          Click a section to toggle · adjust counts below
        </span>
      </div>

      {/* Architectural SVG Auditorium Blueprint */}
      <div className="relative bg-secondary/25 px-3 py-5 sm:px-6 sm:py-6">
        <svg
          viewBox="0 0 760 492"
          role="img"
          aria-label={`${event.venueName} interactive seating zones map`}
          className="mx-auto block h-auto w-full max-w-[700px] select-none"
        >
          {/* Outer Hall Architectural Shell */}
          <path
            d="M 152 16 L 608 16 Q 638 16 648 44 L 742 396 Q 748 424 720 438 Q 380 510 40 438 Q 12 424 18 396 L 112 44 Q 122 16 152 16 Z"
            className="fill-background/80 stroke-border"
            strokeWidth="1.5"
          />

          {/* Subtle Acoustic Wing Lines */}
          <path
            d="M 136 80 L 106 164 M 624 80 L 654 164"
            className="stroke-border/70"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Stage Platform */}
          <g aria-hidden="true">
            <path
              d="M 206 24 L 554 24 L 566 64 Q 380 106 194 64 Z"
              className="fill-neutral-900 stroke-neutral-700 dark:fill-neutral-950 dark:stroke-neutral-800"
              strokeWidth="1.5"
            />
            {/* Warm Tungsten Stage Edge Arc */}
            <path
              d="M 200 63 Q 380 103 560 63"
              fill="none"
              className="stroke-amber-400/85"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <text
              x="380"
              y="51"
              textAnchor="middle"
              className="fill-amber-300 text-[12px] font-semibold tracking-[0.22em]"
            >
              STAGE
            </text>
            <text
              x="380"
              y="69"
              textAnchor="middle"
              className="fill-neutral-400 text-[10px] font-medium tracking-[0.06em]"
            >
              {event.venueName}
            </text>
          </g>

          {/* Interactive Concert Zones */}
          {ZONE_GEOMETRIES.map((zone) => {
            const tier = tiersById.get(zone.tierId)
            if (!tier) {
              return null
            }

            const qty = quantities[zone.tierId] ?? 0
            const remaining = getRemainingForTier(event.slug, zone.tierId)
            const isSoldOut = remaining <= 0
            const isSelected = qty > 0
            const isHovered = hoveredTierId === zone.tierId

            return (
              <g
                key={zone.tierId}
                role="button"
                tabIndex={isSoldOut ? -1 : 0}
                aria-disabled={isSoldOut}
                aria-pressed={isSelected}
                aria-label={`${tier.name}, ${tier.sectionLabel}, ${formatCurrency(tier.priceCents)}, ${remaining} remaining${isSelected ? `, ${qty} selected` : ""}`}
                onClick={() => {
                  if (!isSoldOut) {
                    onToggleTier(zone.tierId)
                  }
                }}
                onKeyDown={(e) => handleKeyDown(e, zone.tierId, isSoldOut)}
                onMouseEnter={() => setHoveredTierId(zone.tierId)}
                onMouseLeave={() => setHoveredTierId(null)}
                onFocus={() => setHoveredTierId(zone.tierId)}
                onBlur={() => setHoveredTierId(null)}
                className={cn(
                  "outline-none transition-opacity",
                  isSoldOut ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                )}
              >
                {/* Zone Shape */}
                <path
                  d={zone.path}
                  strokeWidth={isSelected || isHovered ? 2.25 : 1.5}
                  className={cn(
                    "transition-colors duration-150",
                    isSoldOut
                      ? "fill-muted stroke-border"
                      : isSelected
                        ? "fill-brand stroke-brand"
                        : zone.isVip
                          ? isHovered
                            ? "fill-amber-500/20 stroke-brand"
                            : "fill-amber-500/12 stroke-amber-500/55"
                          : isHovered
                            ? "fill-brand/12 stroke-brand"
                            : "fill-secondary/75 stroke-border"
                  )}
                />

                {/* Architectural Contour / Box Lines */}
                {zone.guideLines.map((d) => (
                  <path
                    key={d}
                    d={d}
                    fill="none"
                    strokeWidth="1"
                    className={cn(
                      "pointer-events-none transition-colors",
                      isSelected
                        ? "stroke-white/20"
                        : zone.isVip
                          ? "stroke-amber-500/25"
                          : "stroke-foreground/10"
                    )}
                  />
                ))}

                {/* Center Aisle Accent for General Admission */}
                {zone.tierId === "general-admission" && (
                  <line
                    x1="380"
                    y1="214"
                    x2="380"
                    y2="340"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    className={cn(
                      "pointer-events-none",
                      isSelected ? "stroke-white/20" : "stroke-foreground/10"
                    )}
                  />
                )}

                {/* Selected Pill Badge inside Zone */}
                {isSelected && (
                  <g className="pointer-events-none">
                    <rect
                      x={zone.labelX - 46}
                      y={zone.badgeY - 11}
                      width="92"
                      height="21"
                      rx="6"
                      className="fill-black/25"
                    />
                    <text
                      x={zone.labelX}
                      y={zone.badgeY + 3}
                      textAnchor="middle"
                      className="fill-white font-mono text-[10.5px] font-semibold"
                    >
                      ✓ {qty} SELECTED
                    </text>
                  </g>
                )}

                {/* Zone Title */}
                <text
                  x={zone.labelX}
                  y={isSelected ? zone.labelY + 6 : zone.labelY - 2}
                  textAnchor="middle"
                  className={cn(
                    "pointer-events-none font-heading text-[16px] font-bold tracking-tight transition-colors",
                    isSelected ? "fill-white" : "fill-foreground"
                  )}
                >
                  {tier.name}
                </text>

                {/* Zone Price + Availability */}
                <text
                  x={zone.labelX}
                  y={isSelected ? zone.labelY + 25 : zone.labelY + 18}
                  textAnchor="middle"
                  className={cn(
                    "pointer-events-none font-mono text-[12px] font-medium transition-colors",
                    isSelected ? "fill-white/90" : "fill-muted-foreground"
                  )}
                >
                  {formatCurrency(tier.priceCents)} ·{" "}
                  {isSoldOut ? "Sold out" : `${remaining} left`}
                </text>
              </g>
            )
          })}

          {/* Mezzanine Deck Divider Label */}
          <text
            x="380"
            y="357"
            textAnchor="middle"
            className="pointer-events-none fill-muted-foreground text-[9.5px] font-medium tracking-[0.14em]"
          >
            ELEVATED MEZZANINE DECK
          </text>

          {/* Architectural Entrance Markers */}
          <text
            x="30"
            y="386"
            className="pointer-events-none fill-muted-foreground/80 text-[9px] font-medium"
            transform="rotate(-74 30 386)"
          >
            WEST ENTRANCE · VIP
          </text>
          <text
            x="732"
            y="340"
            className="pointer-events-none fill-muted-foreground/80 text-[9px] font-medium"
            transform="rotate(74 732 340)"
          >
            MAIN PLAZA GATES
          </text>
        </svg>
      </div>

      {/* Bottom Interactive Zone Strip */}
      <div className="border-t border-border bg-background/60 px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {event.tiers.map((tier) => {
              const qty = quantities[tier.id] ?? 0
              const remaining = getRemainingForTier(event.slug, tier.id)
              const isSelected = qty > 0
              const isSoldOut = remaining <= 0

              return (
                <button
                  key={tier.id}
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => onToggleTier(tier.id)}
                  onMouseEnter={() => setHoveredTierId(tier.id)}
                  onMouseLeave={() => setHoveredTierId(null)}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSoldOut
                      ? "cursor-not-allowed border-border bg-muted text-muted-foreground opacity-60"
                      : isSelected
                        ? "border-brand bg-brand text-brand-foreground"
                        : "border-border bg-card text-foreground hover:border-brand/60 hover:bg-brand/5"
                  )}
                >
                  {isSelected && (
                    <Check className="size-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{tier.name}</span>
                  <span
                    className={cn(
                      "font-mono tabular-nums",
                      isSelected ? "text-white/90" : "text-muted-foreground"
                    )}
                  >
                    {isSelected ? `×${qty}` : formatCurrency(tier.priceCents)}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
            {activePreviewTier ? (
              <>
                <Sparkles className="size-3.5 text-brand" aria-hidden="true" />
                <span>
                  <strong className="font-medium text-foreground">
                    {activePreviewTier.name}:
                  </strong>{" "}
                  {activePreviewTier.sectionLabel}
                </span>
              </>
            ) : (
              <span>Hover or click any zone to inspect</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
