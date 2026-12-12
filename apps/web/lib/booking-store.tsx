"use client"

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react"
import { liveCartStorageSchema, type BookingResponse } from "@workspace/shared"
import {
  BookingStoreContext,
  useBookingStore,
  type BookingStoreValue,
  type EventRef,
} from "./booking-context"

const CART_STORAGE_KEY = "techkraft-ticketing:cart:v4"

export { useBookingStore }

export function BookingProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false)
  const [activeEventId, setActiveEventId] = useState<string | null>(null)
  const [activeEventSlug, setActiveEventSlug] = useState<string | null>(null)
  const [quantities, setQuantities] = useState<Record<string, number>>({})

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem(CART_STORAGE_KEY)
      if (savedCart) {
        const parsed = liveCartStorageSchema.safeParse(JSON.parse(savedCart))
        if (parsed.success) {
          setActiveEventId(parsed.data.eventId ?? null)
          setActiveEventSlug(parsed.data.eventSlug ?? null)
          setQuantities(parsed.data.quantities ?? {})
        }
      }
    } catch {
      // Ignore malformed storage data and fall back to empty cart.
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
        JSON.stringify({
          eventId: activeEventId,
          eventSlug: activeEventSlug,
          quantities,
        })
      )
    } catch {
      // Ignore storage quota errors.
    }
  }, [activeEventId, activeEventSlug, isHydrated, quantities])

  const setActiveEvent = useCallback((event: EventRef) => {
    setActiveEventId((prevId) => {
      if (prevId && prevId !== event.id) {
        setQuantities({})
      }
      return event.id
    })
    setActiveEventSlug(event.slug)
  }, [])

  const applyEventContext = useCallback((event?: EventRef) => {
    if (!event) {
      return
    }
    setActiveEventId((prevId) => {
      if (prevId && prevId !== event.id) {
        setQuantities({})
      }
      return event.id
    })
    setActiveEventSlug(event.slug)
  }, [])

  const setQuantity = useCallback(
    (
      ticketTypeId: string,
      quantity: number,
      maxAllowed: number,
      event?: EventRef
    ) => {
      applyEventContext(event)
      const clamped = Math.max(
        0,
        Math.min(Math.max(0, maxAllowed), Math.floor(quantity))
      )
      setQuantities((prev) => {
        const base =
          event && activeEventId && activeEventId !== event.id ? {} : prev
        if (clamped === 0) {
          const next = { ...base }
          delete next[ticketTypeId]
          return next
        }
        return { ...base, [ticketTypeId]: clamped }
      })
    },
    [activeEventId, applyEventContext]
  )

  const toggleTier = useCallback(
    (ticketTypeId: string, maxAllowed: number, event?: EventRef) => {
      applyEventContext(event)
      setQuantities((prev) => {
        const base =
          event && activeEventId && activeEventId !== event.id ? {} : prev
        const current = base[ticketTypeId] ?? 0
        if (current > 0) {
          const next = { ...base }
          delete next[ticketTypeId]
          return next
        }
        if (maxAllowed <= 0) {
          return base
        }
        return { ...base, [ticketTypeId]: 1 }
      })
    },
    [activeEventId, applyEventContext]
  )

  const incrementTier = useCallback(
    (ticketTypeId: string, maxAllowed: number, event?: EventRef) => {
      applyEventContext(event)
      setQuantities((prev) => {
        const base =
          event && activeEventId && activeEventId !== event.id ? {} : prev
        const nextQty = Math.min(
          Math.max(0, maxAllowed),
          (base[ticketTypeId] ?? 0) + 1
        )
        if (nextQty <= 0) {
          return base
        }
        return { ...base, [ticketTypeId]: nextQty }
      })
    },
    [activeEventId, applyEventContext]
  )

  const decrementTier = useCallback((ticketTypeId: string) => {
    setQuantities((prev) => {
      const nextQty = Math.max(0, (prev[ticketTypeId] ?? 0) - 1)
      if (nextQty === 0) {
        const next = { ...prev }
        delete next[ticketTypeId]
        return next
      }
      return { ...prev, [ticketTypeId]: nextQty }
    })
  }, [])

  const clearCart = useCallback(() => {
    setQuantities({})
  }, [])

  const loadBookingIntoCart = useCallback((booking: BookingResponse) => {
    const nextQuantities: Record<string, number> = {}
    for (const item of booking.items) {
      nextQuantities[item.ticketTypeId] = item.quantity
    }
    setActiveEventId(booking.eventId)
    setActiveEventSlug(booking.event?.slug ?? null)
    setQuantities(nextQuantities)
  }, [])

  const totalSelectedTickets = useMemo(
    () =>
      Object.values(quantities).reduce(
        (sum, count) => sum + (count > 0 ? count : 0),
        0
      ),
    [quantities]
  )

  const value = useMemo<BookingStoreValue>(
    () => ({
      isHydrated,
      activeEventId,
      activeEventSlug,
      quantities,
      totalSelectedTickets,
      setActiveEvent,
      toggleTier,
      setQuantity,
      incrementTier,
      decrementTier,
      clearCart,
      loadBookingIntoCart,
    }),
    [
      activeEventId,
      activeEventSlug,
      clearCart,
      decrementTier,
      incrementTier,
      isHydrated,
      loadBookingIntoCart,
      quantities,
      setActiveEvent,
      setQuantity,
      toggleTier,
      totalSelectedTickets,
    ]
  )

  return (
    <BookingStoreContext.Provider value={value}>
      {children}
    </BookingStoreContext.Provider>
  )
}
