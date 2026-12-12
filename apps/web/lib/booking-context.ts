"use client"

import { createContext, useContext } from "react"
import type { BookingResponse } from "@workspace/shared"

export interface EventRef {
  id: string
  slug: string
}

export interface BookingStoreValue {
  isHydrated: boolean
  activeEventId: string | null
  activeEventSlug: string | null
  quantities: Record<string, number>
  totalSelectedTickets: number
  setActiveEvent: (event: EventRef) => void
  toggleTier: (
    ticketTypeId: string,
    maxAllowed: number,
    event?: EventRef
  ) => void
  setQuantity: (
    ticketTypeId: string,
    quantity: number,
    maxAllowed: number,
    event?: EventRef
  ) => void
  incrementTier: (
    ticketTypeId: string,
    maxAllowed: number,
    event?: EventRef
  ) => void
  decrementTier: (ticketTypeId: string) => void
  clearCart: () => void
  loadBookingIntoCart: (booking: BookingResponse) => void
}

export const BookingStoreContext = createContext<BookingStoreValue | null>(null)

export function useBookingStore() {
  const context = useContext(BookingStoreContext)
  if (!context) {
    throw new Error("useBookingStore must be used inside a BookingProvider")
  }
  return context
}
