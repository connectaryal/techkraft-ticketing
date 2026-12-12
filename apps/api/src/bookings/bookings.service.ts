import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, EventStatus, Prisma } from '@workspace/db';
import type { BookingResponse, CreateBookingInput } from '@workspace/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  computeRequestHash,
  generateBookingReference,
  normalizeCreateBookingInput,
  RESERVATION_TTL_MS,
} from './booking.helpers.js';

interface LockedTicketTypeRow {
  id: string;
  eventId: string;
  name: string;
  price: number;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
}

const BOOKING_WITH_ITEMS_SELECT = {
  id: true,
  bookingReference: true,
  status: true,
  eventId: true,
  customerName: true,
  customerEmail: true,
  totalAmount: true,
  requestHash: true,
  expiresAt: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      ticketTypeId: true,
      quantity: true,
      unitPrice: true,
      subtotal: true,
      ticketType: {
        select: {
          name: true,
        },
      },
    },
    orderBy: {
      ticketTypeId: 'asc' as const,
    },
  },
} as const;

type SelectedBookingRecord = Prisma.BookingGetPayload<{
  select: typeof BOOKING_WITH_ITEMS_SELECT;
}>;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async createBooking(
    input: CreateBookingInput,
    idempotencyKey: string,
  ): Promise<BookingResponse> {
    const normalized = normalizeCreateBookingInput(input);
    const requestHash = computeRequestHash(normalized);

    // Fast-path idempotency check before opening a write transaction.
    const existing = await this.prisma.booking.findUnique({
      where: { idempotencyKey },
      select: BOOKING_WITH_ITEMS_SELECT,
    });
    if (existing) {
      return this.resolveIdempotentBooking(existing, requestHash);
    }

    try {
      const booking = await this.prisma.$transaction(
        async (tx) => {
          // 1. Validate that the event exists and is bookable.
          const event = await tx.event.findUnique({
            where: { id: normalized.eventId },
            select: { id: true, status: true },
          });

          if (!event) {
            throw new NotFoundException(
              `Event "${normalized.eventId}" was not found.`,
            );
          }

          if (event.status !== EventStatus.PUBLISHED) {
            throw new BadRequestException(
              'Event is not currently available for booking.',
            );
          }

          // 2. Acquire row-level locks on requested ticket_types in deterministic ascending ID order.
          const sortedTicketTypeIds = normalized.items.map(
            (item) => item.ticketTypeId,
          );

          const lockedRows = await tx.$queryRaw<LockedTicketTypeRow[]>`
            SELECT
              "id",
              "eventId",
              "name",
              "price",
              "totalQuantity",
              "availableQuantity",
              "reservedQuantity",
              "soldQuantity"
            FROM "ticket_types"
            WHERE "id" = ANY(${sortedTicketTypeIds}::text[])
            ORDER BY "id" ASC
            FOR UPDATE
          `;

          // 3. Re-check idempotency key after acquiring locks to handle concurrent same-key races
          // even when the first request consumed the final available ticket.
          const existingInTx = await tx.booking.findUnique({
            where: { idempotencyKey },
            select: BOOKING_WITH_ITEMS_SELECT,
          });
          if (existingInTx) {
            return this.resolveIdempotentBooking(existingInTx, requestHash);
          }

          const lockedById = new Map(lockedRows.map((row) => [row.id, row]));

          // 4. Verify existence, event ownership, and sufficient availability for every item.
          for (const item of normalized.items) {
            const ticketType = lockedById.get(item.ticketTypeId);
            if (!ticketType) {
              throw new NotFoundException(
                `Ticket type "${item.ticketTypeId}" was not found.`,
              );
            }

            if (ticketType.eventId !== event.id) {
              throw new BadRequestException(
                `Ticket type "${item.ticketTypeId}" does not belong to event "${event.id}".`,
              );
            }

            if (ticketType.availableQuantity < item.quantity) {
              throw new ConflictException(
                `Insufficient availability for "${ticketType.name}". Requested ${item.quantity}, available ${ticketType.availableQuantity}.`,
              );
            }
          }

          // 5. Calculate prices strictly from locked database rows (integer cents).
          const preparedItems = normalized.items.map((item) => {
            const ticketType = lockedById.get(item.ticketTypeId)!;
            const unitPrice = ticketType.price;
            const subtotal = unitPrice * item.quantity;
            return {
              ticketTypeId: ticketType.id,
              quantity: item.quantity,
              unitPrice,
              subtotal,
            };
          });

          const totalAmount = preparedItems.reduce(
            (sum, item) => sum + item.subtotal,
            0,
          );

          // 6. Move inventory from available to reserved in deterministic ID order.
          for (const item of preparedItems) {
            await tx.ticketType.update({
              where: { id: item.ticketTypeId },
              data: {
                availableQuantity: { decrement: item.quantity },
                reservedQuantity: { increment: item.quantity },
              },
            });
          }

          // 7. Create PENDING booking + price-snapshotted booking items atomically.
          const expiresAt = new Date(Date.now() + RESERVATION_TTL_MS);
          const created = await tx.booking.create({
            data: {
              bookingReference: generateBookingReference(),
              eventId: event.id,
              customerName: normalized.customerName,
              customerEmail: normalized.customerEmail,
              status: BookingStatus.PENDING,
              totalAmount,
              idempotencyKey,
              requestHash,
              expiresAt,
              items: {
                create: preparedItems,
              },
            },
            select: BOOKING_WITH_ITEMS_SELECT,
          });

          return this.toBookingResponse(created);
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        },
      );

      return booking;
    } catch (error) {
      // Unique constraint race fallback on idempotencyKey: transaction was rolled back automatically.
      if (this.isIdempotencyKeyConflict(error)) {
        const committed = await this.prisma.booking.findUnique({
          where: { idempotencyKey },
          select: BOOKING_WITH_ITEMS_SELECT,
        });
        if (committed) {
          return this.resolveIdempotentBooking(committed, requestHash);
        }
      }
      throw error;
    }
  }

  private resolveIdempotentBooking(
    existing: SelectedBookingRecord,
    requestHash: string,
  ): BookingResponse {
    if (existing.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency-Key was already used with a different booking payload.',
      );
    }
    return this.toBookingResponse(existing);
  }

  private toBookingResponse(record: SelectedBookingRecord): BookingResponse {
    return {
      id: record.id,
      bookingReference: record.bookingReference,
      status: record.status,
      eventId: record.eventId,
      customerName: record.customerName,
      customerEmail: record.customerEmail,
      totalAmount: record.totalAmount,
      expiresAt: record.expiresAt,
      createdAt: record.createdAt,
      items: record.items.map((item) => ({
        id: item.id,
        ticketTypeId: item.ticketTypeId,
        ticketTypeName: item.ticketType.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.subtotal,
      })),
    };
  }

  private isIdempotencyKeyConflict(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      return false;
    }
    if (error.code !== 'P2002') {
      return false;
    }
    const target = error.meta?.target;
    if (Array.isArray(target)) {
      return target.includes('idempotencyKey');
    }
    if (typeof target === 'string') {
      return target.includes('idempotencyKey');
    }
    return true;
  }
}
