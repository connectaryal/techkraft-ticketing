"use client"

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react"
import {
  buildLineItems,
  calculateSubtotalCents,
  DEFAULT_EVENT_SLUG,
  EMPTY_QUANTITIES,
  getEventBySlug,
  getFeaturedEvent,
  getTotalTicketsCount,
  INITIAL_MOCK_BOOKINGS,
} from "./mock-data"
import {
  bookingRecordListSchema,
  cartStorageSchema,
  type BookingRecord,
  type BookingStatus,
  type SubmitBookingInput,
  type TicketQuantities,
  type TicketTierId,
} from "@workspace/shared"

const CART_STORAGE_KEY = "techkraft-ticketing:cart:v3"
const BOOKINGS_STORAGE_KEY = "techkraft-ticketing:bookings:v1"

interface BookingStoreValue {
  isHydrated: boolean
  activeEventSlug: string
  quantities: TicketQuantities
  totalSelectedTickets: number
  bookings: BookingRecord[]
  toggleTier: (tierId: TicketTierId) => void
  setQuantity: (tierId: TicketTierId, quantity: number) => void
  incrementTier: (tierId: TicketTierId) => void
  decrementTier: (tierId: TicketTierId) => void
  clearCart: () => void
  loadBookingIntoCart: (booking: BookingRecord) => void
  getRemainingForTier: (eventSlug: string, tierId: TicketTierId) => number
  getMaxSelectableForTier: (eventSlug: string, tierId: TicketTierId) => number
  getBookingById: (id: string) => BookingRecord | undefined
  submitBooking: (input: SubmitBookingInput) => BookingRecord | null
  updateBookingStatus: (id: string, status: BookingStatus) => void
}

const BookingStoreContext = createContext<BookingStoreValue | null>(null)

function getStatusNote(status: BookingStatus): string {
  switch (status) {
    case "CONFIRMED":
      return "Payment verified and seats locked. Your digital passes are ready for gate check-in."
    case "PENDING":
      return "Tickets are temporarily reserved while we await payment confirmation from your provider."
    case "FAILED":
      return "Payment authorization was declined and no charge was captured. Reserved seats have been released."
  }
}

function generateBookingReference(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000)
  return `TK-2026-${randomDigits}`
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false)
  const [activeEventSlug, setActiveEventSlug] =
    useState<string>(DEFAULT_EVENT_SLUG)
  const [quantities, setQuantities] =
    useState<TicketQuantities>(EMPTY_QUANTITIES)
  const [bookings, setBookings] =
    useState<BookingRecord[]>(INITIAL_MOCK_BOOKINGS)

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem(CART_STORAGE_KEY)
      if (savedCart) {
        const parsed = cartStorageSchema.safeParse(JSON.parse(savedCart))
        if (parsed.success) {
          if (parsed.data.eventSlug) {
            setActiveEventSlug(parsed.data.eventSlug)
          }
          if (parsed.data.quantities) {
            setQuantities({
              vip: parsed.data.quantities.vip ?? 0,
              "front-row": parsed.data.quantities["front-row"] ?? 0,
              "general-admission":
                parsed.data.quantities["general-admission"] ?? 0,
            })
          }
        }
      }

      const savedBookings = window.localStorage.getItem(BOOKINGS_STORAGE_KEY)
      if (savedBookings) {
        const parsedBookings = bookingRecordListSchema.safeParse(
          JSON.parse(savedBookings)
        )
        if (parsedBookings.success && parsedBookings.data.length > 0) {
          setBookings(parsedBookings.data)
        }
      }
    } catch {
      // Ignore malformed storage data and fall back to defaults.
    } finally {
      setIsHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!isHydrated) {
      return
    }
    try {
      window.localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ eventSlug: activeEventSlug, quantities })
      )
    } catch {
      // Ignore storage quota errors.
    }
  }, [activeEventSlug, isHydrated, quantities])

  useEffect(() => {
    if (!isHydrated) {
      return
    }
    try {
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings))
    } catch {
      // Ignore storage quota errors.
    }
  }, [bookings, isHydrated])

  const getRemainingForTier = useCallback(
    (eventSlug: string, tierId: TicketTierId): number => {
      const event = getEventBySlug(eventSlug) ?? getFeaturedEvent()
      const tier = event.tiers.find((t) => t.id === tierId)
      if (!tier) {
        return 0
      }

      const initialIds = new Set(INITIAL_MOCK_BOOKINGS.map((b) => b.id))
      const sessionReserved = bookings
        .filter(
          (booking) =>
            !initialIds.has(booking.id) &&
            booking.eventSlug === event.slug &&
            (booking.status === "CONFIRMED" || booking.status === "PENDING")
        )
        .reduce((sum, booking) => {
          const match = booking.items.find((item) => item.tierId === tierId)
          return sum + (match?.quantity ?? 0)
        }, 0)

      return Math.max(0, tier.remaining - sessionReserved)
    },
    [bookings]
  )

  const getMaxSelectableForTier = useCallback(
    (eventSlug: string, tierId: TicketTierId): number => {
      const event = getEventBySlug(eventSlug) ?? getFeaturedEvent()
      const tier = event.tiers.find((t) => t.id === tierId)
      if (!tier) {
        return 0
      }
      const remaining = getRemainingForTier(eventSlug, tierId)
      return Math.min(tier.maxPerOrder, remaining)
    },
    [getRemainingForTier]
  )

  const setQuantity = useCallback(
    (tierId: TicketTierId, quantity: number) => {
      const maxAllowed = getMaxSelectableForTier(activeEventSlug, tierId)
      const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(quantity)))
      setQuantities((prev) => ({
        ...prev,
        [tierId]: clamped,
      }))
    },
    [activeEventSlug, getMaxSelectableForTier]
  )

  const toggleTier = useCallback(
    (tierId: TicketTierId) => {
      const maxAllowed = getMaxSelectableForTier(activeEventSlug, tierId)
      setQuantities((prev) => {
        const current = prev[tierId] ?? 0
        if (current > 0) {
          return { ...prev, [tierId]: 0 }
        }
        return { ...prev, [tierId]: maxAllowed > 0 ? 1 : 0 }
      })
    },
    [activeEventSlug, getMaxSelectableForTier]
  )

  const incrementTier = useCallback(
    (tierId: TicketTierId) => {
      const maxAllowed = getMaxSelectableForTier(activeEventSlug, tierId)
      setQuantities((prev) => ({
        ...prev,
        [tierId]: Math.min(maxAllowed, (prev[tierId] ?? 0) + 1),
      }))
    },
    [activeEventSlug, getMaxSelectableForTier]
  )

  const decrementTier = useCallback((tierId: TicketTierId) => {
    setQuantities((prev) => ({
      ...prev,
      [tierId]: Math.max(0, (prev[tierId] ?? 0) - 1),
    }))
  }, [])

  const clearCart = useCallback(() => {
    setQuantities(EMPTY_QUANTITIES)
  }, [])

  const loadBookingIntoCart = useCallback(
    (booking: BookingRecord) => {
      const nextQuantities: TicketQuantities = { ...EMPTY_QUANTITIES }
      for (const item of booking.items) {
        const maxAllowed = getMaxSelectableForTier(
          booking.eventSlug,
          item.tierId
        )
        nextQuantities[item.tierId] = Math.min(maxAllowed, item.quantity)
      }
      setActiveEventSlug(booking.eventSlug)
      setQuantities(nextQuantities)
    },
    [getMaxSelectableForTier]
  )

  const getBookingById = useCallback(
    (id: string) => bookings.find((booking) => booking.id === id),
    [bookings]
  )

  const submitBooking = useCallback(
    ({
      eventSlug = activeEventSlug,
      customer,
      simulatedOutcome,
    }: SubmitBookingInput): BookingRecord | null => {
      const event = getEventBySlug(eventSlug) ?? getFeaturedEvent()
      const items = buildLineItems(event, quantities)
      if (items.length === 0) {
        return null
      }

      for (const item of items) {
        const remaining = getRemainingForTier(event.slug, item.tierId)
        if (item.quantity > remaining) {
          return null
        }
      }

      const subtotalCents = calculateSubtotalCents(event, quantities)
      const serviceFeeCents = 0
      const totalCents = subtotalCents + serviceFeeCents
      const id = `bk-${Date.now().toString(36)}`

      const record: BookingRecord = {
        id,
        reference: generateBookingReference(),
        eventSlug: event.slug,
        eventTitle: event.title,
        eventDate: `${event.dayOfWeek}, ${event.displayDate}`,
        eventTime: event.showTime,
        venueName: event.venueName,
        city: event.city,
        status: simulatedOutcome,
        items,
        subtotalCents,
        serviceFeeCents,
        totalCents,
        customer: {
          fullName: customer.fullName.trim(),
          email: customer.email.trim(),
          phone: customer.phone.trim(),
        },
        createdAtISO: new Date().toISOString(),
        statusNote: getStatusNote(simulatedOutcome),
      }

      setBookings((prev) => [record, ...prev])
      if (simulatedOutcome !== "FAILED") {
        setQuantities(EMPTY_QUANTITIES)
      }
      return record
    },
    [activeEventSlug, getRemainingForTier, quantities]
  )

  const updateBookingStatus = useCallback(
    (id: string, status: BookingStatus) => {
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === id
            ? {
                ...booking,
                status,
                statusNote: getStatusNote(status),
              }
            : booking
        )
      )
    },
    []
  )

  const totalSelectedTickets = useMemo(
    () => getTotalTicketsCount(quantities),
    [quantities]
  )

  const value = useMemo<BookingStoreValue>(
    () => ({
      isHydrated,
      activeEventSlug,
      quantities,
      totalSelectedTickets,
      bookings,
      toggleTier,
      setQuantity,
      incrementTier,
      decrementTier,
      clearCart,
      loadBookingIntoCart,
      getRemainingForTier,
      getMaxSelectableForTier,
      getBookingById,
      submitBooking,
      updateBookingStatus,
    }),
    [
      activeEventSlug,
      bookings,
      clearCart,
      decrementTier,
      getBookingById,
      getMaxSelectableForTier,
      getRemainingForTier,
      incrementTier,
      isHydrated,
      loadBookingIntoCart,
      quantities,
      setQuantity,
      submitBooking,
      toggleTier,
      totalSelectedTickets,
      updateBookingStatus,
    ]
  )

  return (
    <BookingStoreContext.Provider value={value}>
      {children}
    </BookingStoreContext.Provider>
  )
}

export function useBookingStore() {
  const context = useContext(BookingStoreContext)
  if (!context) {
    throw new Error("useBookingStore must be used inside a BookingProvider")
  }
  return context
}
