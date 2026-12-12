import type { ApiBookingStatus } from "@workspace/shared"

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

export interface FormattedEventDate {
  dateISO: string
  dayOfWeek: string
  displayDate: string
  showTime: string
  doorsTime: string
}

export function formatEventDateParts(
  startDate: Date | string
): FormattedEventDate {
  const date = startDate instanceof Date ? startDate : new Date(startDate)
  if (Number.isNaN(date.getTime())) {
    return {
      dateISO: String(startDate),
      dayOfWeek: "Upcoming",
      displayDate: "Date TBA",
      showTime: "8:00 PM",
      doorsTime: "6:30 PM",
    }
  }

  const dayOfWeek = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(date)
  const displayDate = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date)
  const showTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date)

  const doorsDate = new Date(date.getTime() - 90 * 60 * 1000)
  const doorsTime = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(doorsDate)

  return {
    dateISO: date.toISOString(),
    dayOfWeek,
    displayDate,
    showTime,
    doorsTime,
  }
}

export function formatTimestamp(value: Date | string | null): string | null {
  if (!value) {
    return null
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date)
}

export function getBookingStatusNote(status: ApiBookingStatus): string {
  switch (status) {
    case "CONFIRMED":
      return "Payment verified and seats locked. Your digital passes are ready for gate check-in."
    case "PENDING":
      return "Tickets are temporarily reserved while we await payment confirmation. Complete payment before the hold expires."
    case "FAILED":
      return "Payment authorization was declined and no charge was captured. Reserved seats have been released back to inventory."
    case "EXPIRED":
      return "The reservation hold expired before payment was completed. Reserved seats have been released back to inventory."
  }
}
