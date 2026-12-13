import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, EventStatus, Prisma } from '@workspace/db';
import type {
  BookingResponse,
  CreateBookingInput,
  SimulatePaymentInput,
} from '@workspace/shared';
import { logStructuredEvent } from '../common/logging/structured-logger.js';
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
const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;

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
  private readonly logger = new Logger(BookingsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async listBookings(
    customerEmail?: string,
    options?: { limit?: number; offset?: number },
  ): Promise<BookingResponse[]> {
    const normalizedEmail = customerEmail?.trim().toLowerCase();
    const limit = Math.min(
      MAX_LIST_LIMIT,
      Math.max(1, options?.limit ?? DEFAULT_LIST_LIMIT),
    );
    const offset = Math.max(0, options?.offset ?? 0);

    const records = await this.prisma.booking.findMany({
      where: normalizedEmail ? { customerEmail: normalizedEmail } : undefined,
      select: BOOKING_WITH_ITEMS_SELECT,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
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

          // 3. Re-check idempotency key after acquiring locks using a lightweight
          // index lookup (avoiding multi-table joins on the common new-booking path).
          const existingInTx = await tx.booking.findUnique({
            where: { idempotencyKey },
            select: { id: true, requestHash: true },
          });
          if (existingInTx) {
            if (existingInTx.requestHash !== requestHash) {
              throw new ConflictException(
                'Idempotency-Key was already used with a different booking payload.',
              );
            }
            const fullExisting = await tx.booking.findUniqueOrThrow({
              where: { id: existingInTx.id },
              select: BOOKING_WITH_ITEMS_SELECT,
            });
            return this.toBookingResponse(fullExisting);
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
              logStructuredEvent(
                this.logger,
                'warn',
                'booking.inventory_insufficient',
                {
                  eventId: event.id,
                  ticketTypeId: ticketType.id,
                  requested: item.quantity,
                  available: ticketType.availableQuantity,
                },
              );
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

          // 6. Move inventory from available to reserved in a single batched SQL statement
          // (rows are already locked in deterministic ascending ID order).
          const itemTicketTypeIds = preparedItems.map(
            (item) => item.ticketTypeId,
          );
          const itemQuantities = preparedItems.map((item) => item.quantity);
          await tx.$executeRaw`
            UPDATE "ticket_types" AS tt
            SET
              "availableQuantity" = tt."availableQuantity" - v."quantity",
              "reservedQuantity" = tt."reservedQuantity" + v."quantity",
              "updatedAt" = NOW()
            FROM unnest(${itemTicketTypeIds}::text[], ${itemQuantities}::int[]) AS v("id", "quantity")
            WHERE tt."id" = v."id"
          `;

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

      logStructuredEvent(this.logger, 'log', 'booking.created', {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        eventId: booking.eventId,
        totalAmountCents: booking.totalAmount,
        itemCount: booking.items.length,
        status: booking.status,
      });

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
      logStructuredEvent(this.logger, 'warn', 'payment.rejected_expired', {
        bookingId,
      });
      throw new ConflictException(
        `Booking "${bookingId}" has expired and can no longer be paid.`,
      );
    }

    logStructuredEvent(this.logger, 'log', 'payment.finalized', {
      bookingId: result.booking.id,
      bookingReference: result.booking.bookingReference,
      outcome: input.outcome,
      status: result.booking.status,
      totalAmountCents: result.booking.totalAmount,
    });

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

    if (expiredBookingIds.length > 0) {
      logStructuredEvent(this.logger, 'log', 'booking.expiration_sweep', {
        expiredCount: expiredBookingIds.length,
      });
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
    const quantities = items.map((item) => item.quantity);
    await tx.$queryRaw`
      SELECT "id"
      FROM "ticket_types"
      WHERE "id" = ANY(${ticketTypeIds}::text[])
      ORDER BY "id" ASC
      FOR UPDATE
    `;

    if (targetStatus === BookingStatus.CONFIRMED) {
      await tx.$executeRaw`
        UPDATE "ticket_types" AS tt
        SET
          "reservedQuantity" = tt."reservedQuantity" - v."quantity",
          "soldQuantity" = tt."soldQuantity" + v."quantity",
          "updatedAt" = NOW()
        FROM unnest(${ticketTypeIds}::text[], ${quantities}::int[]) AS v("id", "quantity")
        WHERE tt."id" = v."id"
      `;
    } else {
      await tx.$executeRaw`
        UPDATE "ticket_types" AS tt
        SET
          "reservedQuantity" = tt."reservedQuantity" - v."quantity",
          "availableQuantity" = tt."availableQuantity" + v."quantity",
          "updatedAt" = NOW()
        FROM unnest(${ticketTypeIds}::text[], ${quantities}::int[]) AS v("id", "quantity")
        WHERE tt."id" = v."id"
      `;
    }
  }

  private resolveIdempotentBooking(
    existing: SelectedBookingRecord,
    requestHash: string,
  ): BookingResponse {
    if (existing.requestHash !== requestHash) {
      logStructuredEvent(this.logger, 'warn', 'booking.idempotency_conflict', {
        bookingId: existing.id,
      });
      throw new ConflictException(
        'Idempotency-Key was already used with a different booking payload.',
      );
    }
    logStructuredEvent(this.logger, 'log', 'booking.idempotency_replay', {
      bookingId: existing.id,
      bookingReference: existing.bookingReference,
    });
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
