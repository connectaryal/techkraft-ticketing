import type { CreateBookingInput } from "@workspace/shared"

export function buildBookingAttemptFingerprint(
  input: CreateBookingInput
): string {
  const normalizedItems = [...input.items]
    .map((item) => ({
      ticketTypeId: item.ticketTypeId.trim(),
      quantity: item.quantity,
    }))
    .sort((a, b) =>
      a.ticketTypeId < b.ticketTypeId
        ? -1
        : a.ticketTypeId > b.ticketTypeId
          ? 1
          : 0
    )

  return JSON.stringify({
    eventId: input.eventId.trim(),
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    items: normalizedItems,
  })
}

export function generateIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `bk-${crypto.randomUUID()}`
  }

  return `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
