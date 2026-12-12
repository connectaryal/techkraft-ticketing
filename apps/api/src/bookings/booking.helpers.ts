import { createHash, randomBytes } from 'node:crypto';
import type { CreateBookingInput } from '@workspace/shared';

export const RESERVATION_TTL_MS = 15 * 60 * 1000;

export interface NormalizedBookingItem {
  ticketTypeId: string;
  quantity: number;
}

export interface NormalizedCreateBookingInput {
  eventId: string;
  customerName: string;
  customerEmail: string;
  items: NormalizedBookingItem[];
}

export function normalizeCreateBookingInput(
  input: CreateBookingInput,
): NormalizedCreateBookingInput {
  return {
    eventId: input.eventId.trim(),
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    items: [...input.items]
      .map((item) => ({
        ticketTypeId: item.ticketTypeId.trim(),
        quantity: item.quantity,
      }))
      .sort((a, b) =>
        a.ticketTypeId < b.ticketTypeId
          ? -1
          : a.ticketTypeId > b.ticketTypeId
            ? 1
            : 0,
      ),
  };
}

export function computeRequestHash(
  normalized: NormalizedCreateBookingInput,
): string {
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export function generateBookingReference(now = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `TK-${year}-${suffix}`;
}
