import type {
  EventDetail,
  EventHighlight,
  EventScheduleItem,
  TicketTierId,
  TicketTypeAvailability,
} from "@workspace/shared"
import { formatEventDateParts } from "./formatters"
import { getEventBySlug as getStaticEventMetadata } from "./mock-data"

export interface LiveTicketTier {
  ticketTypeId: string
  zoneId: TicketTierId | null
  name: string
  priceCents: number
  totalCapacity: number
  remaining: number
  maxPerOrder: number
  sectionLabel: string
  description: string
  perks: string[]
}

export interface LiveConcertEvent {
  id: string
  slug: string
  title: string
  subtitle: string
  artist: string
  supportActs: string[]
  dateISO: string
  displayDate: string
  dayOfWeek: string
  doorsTime: string
  showTime: string
  venueName: string
  venueAddress: string
  city: string
  heroImage: string
  venueImage: string
  description: string
  extendedDescription: string
  highlights: EventHighlight[]
  schedule: EventScheduleItem[]
  venueNotes: string[]
  tiers: LiveTicketTier[]
}

const MAX_PER_ORDER_LIMIT = 10

export function inferZoneIdFromTierName(name: string): TicketTierId | null {
  const normalized = name.trim().toLowerCase()
  if (normalized.includes("vip")) {
    return "vip"
  }
  if (normalized.includes("front")) {
    return "front-row"
  }
  if (normalized.includes("general")) {
    return "general-admission"
  }
  return null
}

function adaptTicketType(
  ticketType: TicketTypeAvailability,
  staticEvent: ReturnType<typeof getStaticEventMetadata>
): LiveTicketTier {
  const zoneId = inferZoneIdFromTierName(ticketType.name)
  const staticTier = staticEvent?.tiers.find(
    (item) =>
      (zoneId && item.id === zoneId) ||
      item.name.toLowerCase() === ticketType.name.toLowerCase()
  )

  return {
    ticketTypeId: ticketType.id,
    zoneId,
    name: ticketType.name,
    priceCents: ticketType.price,
    totalCapacity: ticketType.totalQuantity,
    remaining: ticketType.availableQuantity,
    maxPerOrder: staticTier?.maxPerOrder ?? MAX_PER_ORDER_LIMIT,
    sectionLabel: staticTier?.sectionLabel ?? `${ticketType.name} Section`,
    description:
      ticketType.description ??
      staticTier?.description ??
      `Direct box-office ${ticketType.name} admission.`,
    perks: staticTier?.perks ?? [
      "Direct box-office ticket allocation",
      "Instant digital pass upon confirmation",
    ],
  }
}

export function adaptEventDetail(event: EventDetail): LiveConcertEvent {
  const staticMeta = getStaticEventMetadata(event.slug)
  const dateParts = formatEventDateParts(event.startDate)

  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    subtitle: staticMeta?.subtitle ?? event.description,
    artist: staticMeta?.artist ?? event.title,
    supportActs: staticMeta?.supportActs ?? [],
    dateISO: dateParts.dateISO,
    displayDate: dateParts.displayDate,
    dayOfWeek: dateParts.dayOfWeek,
    doorsTime: dateParts.doorsTime,
    showTime: dateParts.showTime,
    venueName: event.venue,
    venueAddress: staticMeta?.venueAddress ?? event.venue,
    city: event.location,
    heroImage: staticMeta?.heroImage ?? "/images/concert-hero.jpg",
    venueImage: staticMeta?.venueImage ?? "/images/concert-venue.jpg",
    description: event.description,
    extendedDescription: staticMeta?.extendedDescription ?? event.description,
    highlights: staticMeta?.highlights ?? [
      {
        title: "Direct box-office pricing",
        detail:
          "Server-verified pricing with zero hidden fees and instant digital pass issuance.",
      },
      {
        title: "Atomic seat reservation",
        detail:
          "Selected ticket categories are reserved together with guaranteed inventory accuracy.",
      },
      {
        title: "Live availability",
        detail:
          "Remaining seat counts reflect real-time box-office inventory.",
      },
    ],
    schedule: staticMeta?.schedule ?? [
      {
        time: dateParts.doorsTime,
        title: "Doors Open",
        detail: `Main entrances open at ${event.venue}.`,
      },
      {
        time: dateParts.showTime,
        title: event.title,
        detail: "Main headline performance.",
      },
    ],
    venueNotes: staticMeta?.venueNotes ?? [
      "Digital passes are scanned at the venue entrance.",
      "Please arrive early for smooth check-in.",
    ],
    tiers: event.ticketTypes.map((ticketType) =>
      adaptTicketType(ticketType, staticMeta)
    ),
  }
}
