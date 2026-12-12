import { describe, expect, it } from 'vitest';
import {
  calculateExpiresAt,
  canTransitionBookingStatus,
  computeRequestHash,
  generateBookingReference,
  getInventoryDeltaForTransition,
  isBookingExpired,
  normalizeCreateBookingInput,
  resolvePaymentTargetStatus,
} from './booking.helpers.js';

describe('booking.helpers', () => {
  it('normalizes customer fields and sorts items deterministically by ticketTypeId', () => {
    const normalized = normalizeCreateBookingInput({
      eventId: '  evt-1  ',
      customerName: '  Ada Lovelace  ',
      customerEmail: '  ADA@Example.COM ',
      items: [
        { ticketTypeId: ' tt-b ', quantity: 2 },
        { ticketTypeId: ' tt-a ', quantity: 1 },
      ],
    });

    expect(normalized).toEqual({
      eventId: 'evt-1',
      customerName: 'Ada Lovelace',
      customerEmail: 'ada@example.com',
      items: [
        { ticketTypeId: 'tt-a', quantity: 1 },
        { ticketTypeId: 'tt-b', quantity: 2 },
      ],
    });
  });

  it('produces identical request hashes for equivalent normalized payloads and differs on changes', () => {
    const hashA = computeRequestHash(
      normalizeCreateBookingInput({
        eventId: 'evt-1',
        customerName: 'Jordan Taylor',
        customerEmail: 'Jordan@Example.com',
        items: [
          { ticketTypeId: 'tt-2', quantity: 2 },
          { ticketTypeId: 'tt-1', quantity: 1 },
        ],
      }),
    );

    const hashB = computeRequestHash(
      normalizeCreateBookingInput({
        eventId: ' evt-1 ',
        customerName: ' Jordan Taylor ',
        customerEmail: 'jordan@example.com',
        items: [
          { ticketTypeId: 'tt-1', quantity: 1 },
          { ticketTypeId: 'tt-2', quantity: 2 },
        ],
      }),
    );

    const hashDifferentQty = computeRequestHash(
      normalizeCreateBookingInput({
        eventId: 'evt-1',
        customerName: 'Jordan Taylor',
        customerEmail: 'jordan@example.com',
        items: [
          { ticketTypeId: 'tt-1', quantity: 2 },
          { ticketTypeId: 'tt-2', quantity: 2 },
        ],
      }),
    );

    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashDifferentQty);
  });

  it('generates formatted unique booking references', () => {
    const now = new Date('2026-10-17T20:00:00.000Z');
    const refA = generateBookingReference(now);
    const refB = generateBookingReference(now);

    expect(refA).toMatch(/^TK-2026-[0-9A-F]{8}$/);
    expect(refB).toMatch(/^TK-2026-[0-9A-F]{8}$/);
    expect(refA).not.toBe(refB);
  });

  it('evaluates expiration timestamps accurately at boundaries', () => {
    const start = new Date('2026-10-17T20:00:00.000Z');
    const expiresAt = calculateExpiresAt(start, 900);

    expect(expiresAt.toISOString()).toBe('2026-10-17T20:15:00.000Z');
    expect(
      isBookingExpired(expiresAt, new Date('2026-10-17T20:14:59.999Z')),
    ).toBe(false);
    expect(
      isBookingExpired(expiresAt, new Date('2026-10-17T20:15:00.000Z')),
    ).toBe(true);
    expect(
      isBookingExpired(expiresAt, new Date('2026-10-17T20:16:00.000Z')),
    ).toBe(true);
    expect(isBookingExpired(null, start)).toBe(false);
  });

  it('resolves payment outcomes, valid transitions, and inventory conservation deltas', () => {
    expect(resolvePaymentTargetStatus('SUCCESS')).toBe('CONFIRMED');
    expect(resolvePaymentTargetStatus('FAILURE')).toBe('FAILED');

    expect(canTransitionBookingStatus('PENDING', 'CONFIRMED')).toBe(true);
    expect(canTransitionBookingStatus('PENDING', 'FAILED')).toBe(true);
    expect(canTransitionBookingStatus('PENDING', 'EXPIRED')).toBe(true);
    expect(canTransitionBookingStatus('PENDING', 'PENDING')).toBe(false);
    expect(canTransitionBookingStatus('CONFIRMED', 'FAILED')).toBe(false);
    expect(canTransitionBookingStatus('FAILED', 'CONFIRMED')).toBe(false);
    expect(canTransitionBookingStatus('EXPIRED', 'CONFIRMED')).toBe(false);

    const confirmedDelta = getInventoryDeltaForTransition('CONFIRMED', 3);
    expect(confirmedDelta).toEqual({
      availableDelta: 0,
      reservedDelta: -3,
      soldDelta: 3,
    });
    expect(
      confirmedDelta.availableDelta +
        confirmedDelta.reservedDelta +
        confirmedDelta.soldDelta,
    ).toBe(0);

    const failedDelta = getInventoryDeltaForTransition('FAILED', 3);
    expect(failedDelta).toEqual({
      availableDelta: 3,
      reservedDelta: -3,
      soldDelta: 0,
    });
    expect(
      failedDelta.availableDelta +
        failedDelta.reservedDelta +
        failedDelta.soldDelta,
    ).toBe(0);

    const expiredDelta = getInventoryDeltaForTransition('EXPIRED', 2);
    expect(expiredDelta).toEqual({
      availableDelta: 2,
      reservedDelta: -2,
      soldDelta: 0,
    });
  });
});
