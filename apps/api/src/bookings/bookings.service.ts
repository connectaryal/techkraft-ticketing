import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, EventStatus, Prisma } from '@workspace/db';
import type {
  BookingResponse,
  CreateBookingInput,
  SimulatePaymentInput,
} from '@workspace/shared';
import { getEnvConfig } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  calculateExpiresAt,
  computeRequestHash,
  generateBookingReference,
  isBookingExpired,
  normalizeCreateBookingInput,
  resolvePaymentTargetStatus,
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

interface LockedBookingRow {
  id: string;
  status: BookingStatus;
  expiresAt: Date | null;
}

export interface ExpireBookingsOptions {
  now?: Date;
  batchSize?: number;
}

export interface ExpireBookingsResult {
  expiredCount: number;
  expiredBookingIds: string[];
}

const DEFAULT_EXPIRATION_BATCH_SIZE = 100;

const BOOKING_WITH_ITEMS_SELECT = {
  id: true,
  bookingReference: true,
  status: true,
  eventId: true,
  event: {
    select: {
      id: true,
      slug: true,
      title: true,
      venue: true,
      location: true,
      startDate: true,
    },
  },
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

  async listBookings(customerEmail?: string): Promise<BookingResponse[]> {
    const normalizedEmail = customerEmail?.trim().toLowerCase();
    const records = await this.prisma.booking.findMany({
      where: normalizedEmail ? { customerEmail: normalizedEmail } : undefined,
      select: BOOKING_WITH_ITEMS_SELECT,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return records.map((record) => this.toBookingResponse(record));
  }

  async getBookingById(bookingId: string): Promise<BookingResponse> {
    const record = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: BOOKING_WITH_ITEMS_SELECT,
    });

    if (!record) {
      throw new NotFoundException(`Booking "${bookingId}" was not found.`);
    }

    return this.toBookingResponse(record);
  }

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
          const { reservationExpirationSeconds } = getEnvConfig();
          const expiresAt = calculateExpiresAt(
            new Date(),
            reservationExpirationSeconds,
          );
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

  async payBooking(
    bookingId: string,
    input: SimulatePaymentInput,
  ): Promise<BookingResponse> {
    // Evaluate simulated payment outside any database transaction so no external
    // payment work is ever performed while holding row-level database locks.
    const targetStatus = resolvePaymentTargetStatus(input.outcome);
    const now = new Date();

    const result = await this.prisma.$transaction(
      async (tx) => {
        // Lock the booking row first so payment and expiration cannot both win.
        const lockedRows = await tx.$queryRaw<LockedBookingRow[]>`
          SELECT "id", "status", "expiresAt"
          FROM "bookings"
          WHERE "id" = ${bookingId}
          FOR UPDATE
        `;

        const booking = lockedRows[0];
        if (!booking) {
          throw new NotFoundException(`Booking "${bookingId}" was not found.`);
        }

        if (booking.status !== BookingStatus.PENDING) {
          throw new ConflictException(
            `Booking "${bookingId}" cannot be paid because its status is ${booking.status}.`,
          );
        }

        // If the reservation hold has already elapsed, finalize expiration atomically
        // and release reserved inventory once before rejecting payment.
        if (isBookingExpired(booking.expiresAt, now)) {
          await this.applyInventoryTransition(
            tx,
            booking.id,
            BookingStatus.EXPIRED,
          );
          await tx.booking.update({
            where: { id: booking.id },
            data: { status: BookingStatus.EXPIRED },
          });
          return { kind: 'expired' as const };
        }

        await this.applyInventoryTransition(tx, booking.id, targetStatus);

        const updated = await tx.booking.update({
          where: { id: booking.id },
          data: { status: targetStatus },
          select: BOOKING_WITH_ITEMS_SELECT,
        });

        return {
          kind: 'updated' as const,
          booking: this.toBookingResponse(updated),
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );

    if (result.kind === 'expired') {
      throw new ConflictException(
        `Booking "${bookingId}" has expired and can no longer be paid.`,
      );
    }

    return result.booking;
  }

  async expireExpiredBookings(
    options: ExpireBookingsOptions = {},
  ): Promise<ExpireBookingsResult> {
    const now = options.now ?? new Date();
    const batchSize = options.batchSize ?? DEFAULT_EXPIRATION_BATCH_SIZE;

    const candidates = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.PENDING,
        expiresAt: { lte: now },
      },
      select: { id: true },
      orderBy: { expiresAt: 'asc' },
      take: batchSize,
    });

    const expiredBookingIds: string[] = [];

    for (const candidate of candidates) {
      const expired = await this.expireSingleBooking(candidate.id, now);
      if (expired) {
        expiredBookingIds.push(candidate.id);
      }
    }

    return {
      expiredCount: expiredBookingIds.length,
      expiredBookingIds,
    };
  }

  private async expireSingleBooking(
    bookingId: string,
    now: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(
      async (tx) => {
        const lockedRows = await tx.$queryRaw<LockedBookingRow[]>`
          SELECT "id", "status", "expiresAt"
          FROM "bookings"
          WHERE "id" = ${bookingId}
          FOR UPDATE
        `;

        const booking = lockedRows[0];
        if (!booking) {
          return false;
        }

        if (booking.status !== BookingStatus.PENDING) {
          return false;
        }

        if (!isBookingExpired(booking.expiresAt, now)) {
          return false;
        }

        await this.applyInventoryTransition(
          tx,
          booking.id,
          BookingStatus.EXPIRED,
        );

        await tx.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.EXPIRED },
        });

        return true;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }

  private async applyInventoryTransition(
    tx: Prisma.TransactionClient,
    bookingId: string,
    targetStatus: 'CONFIRMED' | 'FAILED' | 'EXPIRED',
  ): Promise<void> {
    const items = await tx.bookingItem.findMany({
      where: { bookingId },
      select: {
        ticketTypeId: true,
        quantity: true,
      },
      orderBy: {
        ticketTypeId: 'asc',
      },
    });

    if (items.length === 0) {
      return;
    }

    const ticketTypeIds = items.map((item) => item.ticketTypeId);
    await tx.$queryRaw`
      SELECT "id"
      FROM "ticket_types"
      WHERE "id" = ANY(${ticketTypeIds}::text[])
      ORDER BY "id" ASC
      FOR UPDATE
    `;

    for (const item of items) {
      if (targetStatus === BookingStatus.CONFIRMED) {
        await tx.ticketType.update({
          where: { id: item.ticketTypeId },
          data: {
            reservedQuantity: { decrement: item.quantity },
            soldQuantity: { increment: item.quantity },
          },
        });
      } else {
        await tx.ticketType.update({
          where: { id: item.ticketTypeId },
          data: {
            reservedQuantity: { decrement: item.quantity },
            availableQuantity: { increment: item.quantity },
          },
        });
      }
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
      event: record.event,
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
