import { createHash, randomBytes } from 'node:crypto';
import type {
  ApiBookingStatus,
  CreateBookingInput,
  PaymentSimulationOutcome,
} from '@workspace/shared';

export const RESERVATION_TTL_MS = 15 * 60 * 1000;

export type TerminalBookingStatus = 'CONFIRMED' | 'FAILED' | 'EXPIRED';

export interface InventoryDelta {
  availableDelta: number;
  reservedDelta: number;
  soldDelta: number;
}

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

export function calculateExpiresAt(now: Date, durationSeconds: number): Date {
  return new Date(now.getTime() + durationSeconds * 1000);
}

export function isBookingExpired(
  expiresAt: Date | null,
  now: Date = new Date(),
): boolean {
  return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}

export function resolvePaymentTargetStatus(
  outcome: PaymentSimulationOutcome,
): 'CONFIRMED' | 'FAILED' {
  return outcome === 'SUCCESS' ? 'CONFIRMED' : 'FAILED';
}

export function canTransitionBookingStatus(
  currentStatus: ApiBookingStatus,
  targetStatus: ApiBookingStatus,
): boolean {
  return (
    currentStatus === 'PENDING' &&
    (targetStatus === 'CONFIRMED' ||
      targetStatus === 'FAILED' ||
      targetStatus === 'EXPIRED')
  );
}

export function getInventoryDeltaForTransition(
  targetStatus: TerminalBookingStatus,
  quantity: number,
): InventoryDelta {
  if (targetStatus === 'CONFIRMED') {
    return {
      availableDelta: 0,
      reservedDelta: -quantity,
      soldDelta: quantity,
    };
  }

  return {
    availableDelta: quantity,
    reservedDelta: -quantity,
    soldDelta: 0,
  };
}
