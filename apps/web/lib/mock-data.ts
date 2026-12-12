import type {
  BookingRecord,
  ConcertEvent,
  TicketQuantities,
  TicketTierId,
} from "@workspace/shared"

export const DEFAULT_EVENT_SLUG = "solstice-sessions-2026"

export const EMPTY_QUANTITIES: TicketQuantities = {
  vip: 0,
  "front-row": 0,
  "general-admission": 0,
}

export const CONCERT_EVENTS: ConcertEvent[] = [
  {
    id: "evt-solstice-2026",
    slug: DEFAULT_EVENT_SLUG,
    title: "Solstice Sessions: Live in Symphony",
    subtitle: "One night only. Full 18-piece string ensemble and modular live rig.",
    artist: "Kaelen Vance & The Nocturne Ensemble",
    supportActs: ["Mira Sol", "Oslo Brass Quartet"],
    dateISO: "2026-10-17T20:00:00-07:00",
    displayDate: "October 17, 2026",
    dayOfWeek: "Saturday",
    doorsTime: "6:30 PM",
    showTime: "8:00 PM",
    venueName: "Harbor Hall Auditorium",
    venueAddress: "410 Waterfront Way",
    city: "Seattle, WA",
    heroImage: "/images/concert-hero.jpg",
    venueImage: "/images/concert-venue.jpg",
    description:
      "An intimate evening pairing analog electronics with an 18-piece chamber orchestra, staged in the round inside Seattle's Harbor Hall Auditorium.",
    extendedDescription:
      "Designed specifically for Harbor Hall's timber acoustics, Solstice Sessions brings together Kaelen Vance's complete catalog alongside new unreleased orchestral arrangements. Seating is strictly capped across three distinct zones so every listener has an unobstructed acoustic line to the stage.",
    highlights: [
      {
        title: "Custom acoustic staging",
        detail:
          "360-degree spatial array calibrated to Harbor Hall's cedar baffles for balanced sound from every section.",
      },
      {
        title: "Two opening performances",
        detail:
          "Doors open at 6:30 PM with sets from Oslo Brass Quartet and vocalist Mira Sol before the main performance.",
      },
      {
        title: "Direct box-office pricing",
        detail:
          "Zero hidden surcharges. Instant digital pass issuance immediately after booking confirmation.",
      },
    ],
    schedule: [
      {
        time: "6:30 PM",
        title: "Doors & Lounge Access",
        detail: "Main concourse bars open; VIP mezzanine check-in opens via West Entrance.",
      },
      {
        time: "7:15 PM",
        title: "Oslo Brass Quartet",
        detail: "30-minute acoustic prelude on the main floor.",
      },
      {
        time: "8:00 PM",
        title: "Mira Sol",
        detail: "Solo piano and vocal set.",
      },
      {
        time: "9:00 PM",
        title: "Kaelen Vance & The Nocturne Ensemble",
        detail: "Full 90-minute headline performance with string orchestra.",
      },
    ],
    venueNotes: [
      "All ages welcome; guests under 16 must be accompanied by an adult.",
      "Digital tickets are scanned at the West and Main Plaza gates.",
      "Small bags (up to 12 × 12 in) permitted; complimentary coat check inside main lobby.",
      "Accessible seating and step-free elevators serve all three ticket zones.",
    ],
    tiers: [
      {
        id: "vip",
        name: "VIP",
        priceCents: 10000,
        totalCapacity: 60,
        remaining: 18,
        maxPerOrder: 6,
        sectionLabel: "Mezzanine Box & Lounge",
        description:
          "Reserved elevated seating with private West Entrance check-in and pre-show acoustic lounge access.",
        perks: [
          "Reserved mezzanine box seat",
          "Dedicated fast-track West Entrance",
          "Pre-show lounge & complimentary coat check",
        ],
      },
      {
        id: "front-row",
        name: "Front Row",
        priceCents: 5000,
        totalCapacity: 150,
        remaining: 42,
        maxPerOrder: 8,
        sectionLabel: "Orchestra Rows A–D",
        description:
          "Closest reserved orchestra seats directly facing the ensemble with unobstructed stage sightlines.",
        perks: [
          "Reserved seat in Orchestra Rows A–D",
          "Priority main-floor entry at 6:30 PM",
          "Direct acoustic sweet spot",
        ],
      },
      {
        id: "general-admission",
        name: "General Admission",
        priceCents: 1000,
        totalCapacity: 800,
        remaining: 214,
        maxPerOrder: 10,
        sectionLabel: "Main Floor & Upper Gallery",
        description:
          "Open standing main floor and first-come gallery seating with full access to main concourse bars.",
        perks: [
          "Main floor & upper gallery access",
          "Full concourse bar & merch access",
          "Instant mobile pass delivery",
        ],
      },
    ],
  },
]

export const INITIAL_MOCK_BOOKINGS: BookingRecord[] = [
  {
    id: "bk-1001",
    reference: "TK-2026-8419",
    eventSlug: DEFAULT_EVENT_SLUG,
    eventTitle: "Solstice Sessions: Live in Symphony",
    eventDate: "Saturday, October 17, 2026",
    eventTime: "8:00 PM",
    venueName: "Harbor Hall Auditorium",
    city: "Seattle, WA",
    status: "CONFIRMED",
    items: [
      {
        tierId: "vip",
        tierName: "VIP",
        unitPriceCents: 10000,
        quantity: 2,
      },
      {
        tierId: "front-row",
        tierName: "Front Row",
        unitPriceCents: 5000,
        quantity: 1,
      },
    ],
    subtotalCents: 25000,
    serviceFeeCents: 0,
    totalCents: 25000,
    customer: {
      fullName: "Elena Rostova",
      email: "elena.rostova@example.com",
      phone: "+1 (206) 555-0148",
    },
    createdAtISO: "2026-10-02T14:22:00Z",
    statusNote:
      "Payment verified and seats locked. Your digital passes are ready for gate check-in.",
  },
  {
    id: "bk-1002",
    reference: "TK-2026-7392",
    eventSlug: DEFAULT_EVENT_SLUG,
    eventTitle: "Solstice Sessions: Live in Symphony",
    eventDate: "Saturday, October 17, 2026",
    eventTime: "8:00 PM",
    venueName: "Harbor Hall Auditorium",
    city: "Seattle, WA",
    status: "PENDING",
    items: [
      {
        tierId: "general-admission",
        tierName: "General Admission",
        unitPriceCents: 1000,
        quantity: 3,
      },
    ],
    subtotalCents: 3000,
    serviceFeeCents: 0,
    totalCents: 3000,
    customer: {
      fullName: "Marcus Chen",
      email: "marcus.chen@example.com",
      phone: "+1 (206) 555-0192",
    },
    createdAtISO: "2026-10-08T18:05:00Z",
    statusNote:
      "Tickets are temporarily reserved while we await payment confirmation from your bank.",
  },
  {
    id: "bk-1003",
    reference: "TK-2026-6104",
    eventSlug: DEFAULT_EVENT_SLUG,
    eventTitle: "Solstice Sessions: Live in Symphony",
    eventDate: "Saturday, October 17, 2026",
    eventTime: "8:00 PM",
    venueName: "Harbor Hall Auditorium",
    city: "Seattle, WA",
    status: "FAILED",
    items: [
      {
        tierId: "vip",
        tierName: "VIP",
        unitPriceCents: 10000,
        quantity: 1,
      },
    ],
    subtotalCents: 10000,
    serviceFeeCents: 0,
    totalCents: 10000,
    customer: {
      fullName: "Priya Nair",
      email: "priya.nair@example.com",
      phone: "+1 (206) 555-0117",
    },
    createdAtISO: "2026-10-05T09:41:00Z",
    statusNote:
      "Payment authorization was declined and no charge was captured. Reserved seats have been released.",
  },
]

export function getFeaturedEvent(): ConcertEvent {
  return CONCERT_EVENTS[0]!
}

export function getEventBySlug(slug: string): ConcertEvent | undefined {
  return CONCERT_EVENTS.find((event) => event.slug === slug)
}

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function formatExactCurrency(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function getTotalTicketsCount(quantities: TicketQuantities): number {
  return Object.values(quantities).reduce((sum, count) => sum + count, 0)
}

export function calculateSubtotalCents(
  event: ConcertEvent,
  quantities: TicketQuantities
): number {
  return event.tiers.reduce((sum, tier) => {
    const qty = quantities[tier.id] ?? 0
    return sum + tier.priceCents * qty
  }, 0)
}

export function buildLineItems(
  event: ConcertEvent,
  quantities: TicketQuantities
) {
  return event.tiers
    .filter((tier) => (quantities[tier.id] ?? 0) > 0)
    .map((tier) => ({
      tierId: tier.id as TicketTierId,
      tierName: tier.name,
      unitPriceCents: tier.priceCents,
      quantity: quantities[tier.id] ?? 0,
    }))
}
