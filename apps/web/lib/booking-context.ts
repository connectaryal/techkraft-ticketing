"use client"

import { createContext, useContext } from "react"
import type {
  BookingRecord,
  BookingStatus,
  SubmitBookingInput,
  TicketQuantities,
  TicketTierId,
} from "@workspace/shared"

export interface BookingStoreValue {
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

export const BookingStoreContext = createContext<BookingStoreValue | null>(null)

export function useBookingStore() {
  const context = useContext(BookingStoreContext)
  if (!context) {
    throw new Error("useBookingStore must be used inside a BookingProvider")
  }
  return context
}
