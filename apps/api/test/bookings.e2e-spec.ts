import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { BookingStatus, EventStatus } from '@workspace/db';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { BookingsService } from '../src/bookings/bookings.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

interface TestEventFixture {
  eventId: string;
  slug: string;
  vipId: string;
  frontRowId: string;
  gaId: string;
}

describe('Ticketing API & PostgreSQL Reliability (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let bookingsService: BookingsService;
  const createdEventIds: string[] = [];

  async function createTestEvent(options?: {
    status?: EventStatus;
    vipQty?: number;
    frontRowQty?: number;
    gaQty?: number;
  }): Promise<TestEventFixture> {
    const suffix = randomUUID().slice(0, 8);
    const slug = `test-concert-${suffix}`;
    const vipQty = options?.vipQty ?? 10;
    const frontRowQty = options?.frontRowQty ?? 20;
    const gaQty = options?.gaQty ?? 50;

    const event = await prisma.event.create({
      data: {
        slug,
        title: `Test Concert ${suffix}`,
        description: 'Automated PostgreSQL integration test concert.',
        venue: 'Test Hall',
        location: 'Seattle, WA',
        startDate: new Date('2026-11-20T20:00:00.000Z'),
        status: options?.status ?? EventStatus.PUBLISHED,
        ticketTypes: {
          create: [
            {
              name: 'VIP',
              description: 'VIP seats',
              price: 10000,
              totalQuantity: vipQty,
              availableQuantity: vipQty,
              reservedQuantity: 0,
              soldQuantity: 0,
            },
            {
              name: 'Front Row',
              description: 'Front row seats',
              price: 5000,
              totalQuantity: frontRowQty,
              availableQuantity: frontRowQty,
              reservedQuantity: 0,
              soldQuantity: 0,
            },
            {
              name: 'General Admission',
              description: 'GA seats',
              price: 1000,
              totalQuantity: gaQty,
              availableQuantity: gaQty,
              reservedQuantity: 0,
              soldQuantity: 0,
            },
          ],
        },
      },
      include: {
        ticketTypes: true,
      },
    });

    createdEventIds.push(event.id);

    const vip = event.ticketTypes.find((t) => t.name === 'VIP')!;
    const frontRow = event.ticketTypes.find((t) => t.name === 'Front Row')!;
    const ga = event.ticketTypes.find((t) => t.name === 'General Admission')!;

    return {
      eventId: event.id,
      slug: event.slug,
      vipId: vip.id,
      frontRowId: frontRow.id,
      gaId: ga.id,
    };
  }

  async function assertInventoryInvariant(eventId: string): Promise<void> {
    const ticketTypes = await prisma.ticketType.findMany({
      where: { eventId },
    });

    for (const tt of ticketTypes) {
      expect(tt.availableQuantity).toBeGreaterThanOrEqual(0);
      expect(tt.reservedQuantity).toBeGreaterThanOrEqual(0);
      expect(tt.soldQuantity).toBeGreaterThanOrEqual(0);
      expect(tt.availableQuantity + tt.reservedQuantity + tt.soldQuantity).toBe(
        tt.totalQuantity,
      );
    }
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, { webUrl: 'http://localhost:3000' });
    await app.init();

    prisma = app.get(PrismaService);
    bookingsService = app.get(BookingsService);
  });

  afterEach(async () => {
    if (createdEventIds.length === 0) {
      return;
    }

    const ids = createdEventIds.splice(0, createdEventIds.length);
    await prisma.booking.deleteMany({
      where: { eventId: { in: ids } },
    });
    await prisma.event.deleteMany({
      where: { id: { in: ids } },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health & Events API', () => {
    it('reports API and PostgreSQL health', async () => {
      const healthRes = await request(app.getHttpServer())
        .get('/api/v1/health')
        .set('X-Request-Id', 'req-e2e-health-1')
        .expect(200);
      expect(healthRes.body.status).toBe('ok');
      expect(healthRes.headers['x-request-id']).toBe('req-e2e-health-1');
      expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
      expect(healthRes.headers['x-frame-options']).toBe('DENY');
      expect(healthRes.headers['x-powered-by']).toBeUndefined();

      const dbRes = await request(app.getHttpServer())
        .get('/api/v1/health/db')
        .expect(200);
      expect(dbRes.body.status).toBe('ok');
      expect(dbRes.body.database).toBe('connected');
    });

    it('rejects oversized JSON payloads (> 16kb) with 413', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `oversized-${randomUUID()}`)
        .send({
          eventId: 'evt-1',
          customerName: 'A'.repeat(20_000),
          customerEmail: 'large@example.com',
          items: [{ ticketTypeId: 'tt-1', quantity: 1 }],
        })
        .expect(413);
    });

    it('enforces PostgreSQL CHECK constraint on inventory conservation invariant', async () => {
      const fixture = await createTestEvent({ vipQty: 5 });

      await expect(
        prisma.$executeRaw`
          UPDATE "ticket_types"
          SET "availableQuantity" = 4
          WHERE "id" = ${fixture.vipId}
        `,
      ).rejects.toThrow();

      await assertInventoryInvariant(fixture.eventId);
    });

    it('lists only PUBLISHED events and returns event details with live availability', async () => {
      const published = await createTestEvent({ status: EventStatus.PUBLISHED });
      const draft = await createTestEvent({ status: EventStatus.DRAFT });

      const listRes = await request(app.getHttpServer())
        .get('/api/v1/events')
        .expect(200);

      const slugs = (listRes.body as { slug: string }[]).map((e) => e.slug);
      expect(slugs).toContain(published.slug);
      expect(slugs).not.toContain(draft.slug);

      const detailRes = await request(app.getHttpServer())
        .get(`/api/v1/events/${published.slug}`)
        .expect(200);

      expect(detailRes.body.id).toBe(published.eventId);
      expect(detailRes.body.ticketTypes).toHaveLength(3);

      await request(app.getHttpServer())
        .get(`/api/v1/events/${draft.slug}`)
        .expect(404);

      await request(app.getHttpServer())
        .get('/api/v1/events/Invalid_Slug!')
        .expect(400);
    });
  });

  describe('Booking Creation, Validation & Transaction Rollback', () => {
    it('creates an atomic multi-category PENDING booking with server-calculated totals and snapshots', async () => {
      const fixture = await createTestEvent();
      const key = `e2e-create-${randomUUID()}`;

      const res = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', key)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'Jordan@Example.com',
          items: [
            { ticketTypeId: fixture.vipId, quantity: 2 },
            { ticketTypeId: fixture.gaId, quantity: 3 },
          ],
        })
        .expect(201);

      expect(res.body.status).toBe('PENDING');
      expect(res.body.customerEmail).toBe('jordan@example.com');
      // 2 * 10000 + 3 * 1000 = 23000 cents
      expect(res.body.totalAmount).toBe(23000);
      expect(res.body.items).toHaveLength(2);

      const fetched = await request(app.getHttpServer())
        .get(`/api/v1/bookings/${res.body.id}`)
        .expect(200);
      expect(fetched.body.bookingReference).toBe(res.body.bookingReference);
      expect(fetched.body.event.slug).toBe(fixture.slug);

      const history = await request(app.getHttpServer())
        .get('/api/v1/bookings?email=jordan@example.com')
        .expect(200);
      expect(
        (history.body as { id: string }[]).some((b) => b.id === res.body.id),
      ).toBe(true);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      const ga = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.gaId },
      });

      expect(vip.availableQuantity).toBe(8);
      expect(vip.reservedQuantity).toBe(2);
      expect(ga.availableQuantity).toBe(47);
      expect(ga.reservedQuantity).toBe(3);

      await assertInventoryInvariant(fixture.eventId);
    });

    it('rejects invalid booking requests with 400 and unknown entities with 404', async () => {
      const fixture = await createTestEvent();
      const draftFixture = await createTestEvent({ status: EventStatus.DRAFT });

      // Missing Idempotency-Key
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 1 }],
        })
        .expect(400);

      // Unexpected client-supplied price field (strictObject)
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `strict-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          totalAmount: 1,
          items: [{ ticketTypeId: fixture.vipId, quantity: 1 }],
        })
        .expect(400);

      // Duplicate ticketTypeId
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `dup-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [
            { ticketTypeId: fixture.vipId, quantity: 1 },
            { ticketTypeId: fixture.vipId, quantity: 1 },
          ],
        })
        .expect(400);

      // Non-published event
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `draft-${randomUUID()}`)
        .send({
          eventId: draftFixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [{ ticketTypeId: draftFixture.vipId, quantity: 1 }],
        })
        .expect(400);

      // Ticket type belonging to a different event
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `mismatch-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [{ ticketTypeId: draftFixture.vipId, quantity: 1 }],
        })
        .expect(400);

      // Unknown booking ID
      await request(app.getHttpServer())
        .get('/api/v1/bookings/nonexistent-booking-id')
        .expect(404);
    });

    it('rolls back entire transaction on insufficient inventory with zero partial reservation', async () => {
      const fixture = await createTestEvent({ vipQty: 5, gaQty: 1 });

      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `rollback-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [
            { ticketTypeId: fixture.vipId, quantity: 2 },
            { ticketTypeId: fixture.gaId, quantity: 2 }, // exceeds available 1
          ],
        })
        .expect(409);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      const ga = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.gaId },
      });

      expect(vip.availableQuantity).toBe(5);
      expect(vip.reservedQuantity).toBe(0);
      expect(ga.availableQuantity).toBe(1);
      expect(ga.reservedQuantity).toBe(0);

      const bookingsCount = await prisma.booking.count({
        where: { eventId: fixture.eventId },
      });
      expect(bookingsCount).toBe(0);
      await assertInventoryInvariant(fixture.eventId);
    });
  });

  describe('Idempotency & Concurrency Guarantees', () => {
    it('replays identical idempotent request and rejects payload mismatch with 409', async () => {
      const fixture = await createTestEvent({ vipQty: 5, gaQty: 5 });
      const key = `idem-${randomUUID()}`;

      const first = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', key)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [
            { ticketTypeId: fixture.vipId, quantity: 1 },
            { ticketTypeId: fixture.gaId, quantity: 2 },
          ],
        })
        .expect(201);

      // Reversed item order + different email casing => same normalized hash
      const replay = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', key)
        .send({
          eventId: fixture.eventId,
          customerName: ' Jordan Taylor ',
          customerEmail: 'JORDAN@EXAMPLE.COM',
          items: [
            { ticketTypeId: fixture.gaId, quantity: 2 },
            { ticketTypeId: fixture.vipId, quantity: 1 },
          ],
        })
        .expect(201);

      expect(replay.body.id).toBe(first.body.id);

      // Payload mismatch => 409 Conflict
      await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', key)
        .send({
          eventId: fixture.eventId,
          customerName: 'Jordan Taylor',
          customerEmail: 'jordan@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 2 }],
        })
        .expect(409);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(4);
      expect(vip.reservedQuantity).toBe(1);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('handles concurrent duplicate submissions with the same Idempotency-Key without double reservation', async () => {
      const fixture = await createTestEvent({ vipQty: 3 });
      const key = `concurrent-idem-${randomUUID()}`;

      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          request(app.getHttpServer())
            .post('/api/v1/bookings')
            .set('Idempotency-Key', key)
            .send({
              eventId: fixture.eventId,
              customerName: 'Concurrent User',
              customerEmail: 'concurrent@example.com',
              items: [{ ticketTypeId: fixture.vipId, quantity: 2 }],
            }),
        ),
      );

      for (const res of results) {
        expect(res.status).toBe(201);
      }

      const uniqueBookingIds = new Set(results.map((r) => r.body.id as string));
      expect(uniqueBookingIds.size).toBe(1);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(1);
      expect(vip.reservedQuantity).toBe(2);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('prevents overselling under 100 concurrent booking requests for 10 available tickets', async () => {
      const fixture = await createTestEvent({ vipQty: 10 });

      const responses = await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          request(app.getHttpServer())
            .post('/api/v1/bookings')
            .set('Idempotency-Key', `race-100-${i}-${randomUUID()}`)
            .send({
              eventId: fixture.eventId,
              customerName: `Buyer ${i}`,
              customerEmail: `buyer${i}@example.com`,
              items: [{ ticketTypeId: fixture.vipId, quantity: 1 }],
            }),
        ),
      );

      const created = responses.filter((r) => r.status === 201);
      const conflicted = responses.filter((r) => r.status === 409);
      const unexpected = responses.filter(
        (r) => r.status !== 201 && r.status !== 409,
      );

      expect(unexpected).toHaveLength(0);
      expect(created).toHaveLength(10);
      expect(conflicted).toHaveLength(90);

      const uniqueBookingIds = new Set(created.map((r) => r.body.id as string));
      expect(uniqueBookingIds.size).toBe(10);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.totalQuantity).toBe(10);
      expect(vip.availableQuantity).toBe(0);
      expect(vip.reservedQuantity).toBe(10);
      expect(vip.soldQuantity).toBe(0);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('avoids deadlocks when concurrent bookings lock multiple categories in opposite input orders', async () => {
      const fixture = await createTestEvent({ vipQty: 6, gaQty: 6 });

      const responses = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          request(app.getHttpServer())
            .post('/api/v1/bookings')
            .set('Idempotency-Key', `deadlock-${i}-${randomUUID()}`)
            .send({
              eventId: fixture.eventId,
              customerName: `Buyer ${i}`,
              customerEmail: `deadlock${i}@example.com`,
              items:
                i % 2 === 0
                  ? [
                      { ticketTypeId: fixture.vipId, quantity: 1 },
                      { ticketTypeId: fixture.gaId, quantity: 1 },
                    ]
                  : [
                      { ticketTypeId: fixture.gaId, quantity: 1 },
                      { ticketTypeId: fixture.vipId, quantity: 1 },
                    ],
            }),
        ),
      );

      const created = responses.filter((r) => r.status === 201);
      const conflicted = responses.filter((r) => r.status === 409);
      const serverErrors = responses.filter((r) => r.status >= 500);

      expect(serverErrors).toHaveLength(0);
      expect(created).toHaveLength(6);
      expect(conflicted).toHaveLength(6);
      await assertInventoryInvariant(fixture.eventId);
    });
  });

  describe('Payment Simulation, Expiration & Race Conditions', () => {
    it('confirms payment (reserved -> sold) and rejects subsequent payment attempts', async () => {
      const fixture = await createTestEvent({ vipQty: 5 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `pay-ok-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Alex Morgan',
          customerEmail: 'alex@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 2 }],
        })
        .expect(201);

      const paid = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${created.body.id}/pay`)
        .send({ outcome: 'SUCCESS' })
        .expect(200);

      expect(paid.body.status).toBe('CONFIRMED');

      // Second payment attempt must fail with 409 without double-selling
      await request(app.getHttpServer())
        .post(`/api/v1/bookings/${created.body.id}/pay`)
        .send({ outcome: 'SUCCESS' })
        .expect(409);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(3);
      expect(vip.reservedQuantity).toBe(0);
      expect(vip.soldQuantity).toBe(2);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('handles payment failure (reserved -> available) and rejects extra payload fields', async () => {
      const fixture = await createTestEvent({ vipQty: 5 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `pay-fail-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Alex Morgan',
          customerEmail: 'alex@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 2 }],
        })
        .expect(201);

      // Reject unexpected fields
      await request(app.getHttpServer())
        .post(`/api/v1/bookings/${created.body.id}/pay`)
        .send({ outcome: 'FAILURE', totalAmount: 0 })
        .expect(400);

      const failed = await request(app.getHttpServer())
        .post(`/api/v1/bookings/${created.body.id}/pay`)
        .send({ outcome: 'FAILURE' })
        .expect(200);

      expect(failed.body.status).toBe('FAILED');

      // Second attempt must fail with 409 without double-releasing
      await request(app.getHttpServer())
        .post(`/api/v1/bookings/${created.body.id}/pay`)
        .send({ outcome: 'FAILURE' })
        .expect(409);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(5);
      expect(vip.reservedQuantity).toBe(0);
      expect(vip.soldQuantity).toBe(0);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('expires overdue reservations exactly once and blocks payment on expired holds', async () => {
      const fixture = await createTestEvent({ vipQty: 5 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `expire-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Expired User',
          customerEmail: 'expired@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 3 }],
        })
        .expect(201);

      const bookingId = created.body.id as string;

      // Force expiresAt into the past
      await prisma.booking.update({
        where: { id: bookingId },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });

      const firstSweep = await bookingsService.expireExpiredBookings();
      expect(firstSweep.expiredBookingIds).toContain(bookingId);

      // Repeated sweep must be a no-op (no double release)
      const secondSweep = await bookingsService.expireExpiredBookings();
      expect(secondSweep.expiredBookingIds).not.toContain(bookingId);

      // Payment after expiration returns 409 Conflict
      await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/pay`)
        .send({ outcome: 'SUCCESS' })
        .expect(409);

      const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      expect(booking.status).toBe(BookingStatus.EXPIRED);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(5);
      expect(vip.reservedQuantity).toBe(0);
      expect(vip.soldQuantity).toBe(0);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('lazily expires an overdue booking when payment is attempted before sweep runs', async () => {
      const fixture = await createTestEvent({ vipQty: 5 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `lazy-expire-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Late Buyer',
          customerEmail: 'late@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 2 }],
        })
        .expect(201);

      const bookingId = created.body.id as string;

      await prisma.booking.update({
        where: { id: bookingId },
        data: { expiresAt: new Date(Date.now() - 10_000) },
      });

      await request(app.getHttpServer())
        .post(`/api/v1/bookings/${bookingId}/pay`)
        .send({ outcome: 'SUCCESS' })
        .expect(409);

      const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      expect(booking.status).toBe(BookingStatus.EXPIRED);

      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });
      expect(vip.availableQuantity).toBe(5);
      expect(vip.reservedQuantity).toBe(0);
      expect(vip.soldQuantity).toBe(0);
      await assertInventoryInvariant(fixture.eventId);
    });

    it('resolves concurrent payment vs expiration race cleanly with a single terminal transition', async () => {
      const fixture = await createTestEvent({ vipQty: 10 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `race-pay-exp-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Race User',
          customerEmail: 'race@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 4 }],
        })
        .expect(201);

      const bookingId = created.body.id as string;

      // Run payment (using current clock where booking is not yet expired)
      // concurrently with expiration sweep (using future clock past expiresAt).
      const futureNow = new Date(Date.now() + 60 * 60 * 1000);

      const [payResult, sweepResult] = await Promise.all([
        request(app.getHttpServer())
          .post(`/api/v1/bookings/${bookingId}/pay`)
          .send({ outcome: 'SUCCESS' }),
        bookingsService.expireExpiredBookings({ now: futureNow }),
      ]);

      const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });

      if (booking.status === BookingStatus.CONFIRMED) {
        expect(payResult.status).toBe(200);
        expect(sweepResult.expiredBookingIds).not.toContain(bookingId);
        expect(vip.availableQuantity).toBe(6);
        expect(vip.reservedQuantity).toBe(0);
        expect(vip.soldQuantity).toBe(4);
      } else {
        expect(booking.status).toBe(BookingStatus.EXPIRED);
        expect(payResult.status).toBe(409);
        expect(sweepResult.expiredBookingIds).toContain(bookingId);
        expect(vip.availableQuantity).toBe(10);
        expect(vip.reservedQuantity).toBe(0);
        expect(vip.soldQuantity).toBe(0);
      }

      await assertInventoryInvariant(fixture.eventId);
    });

    it('allows only one winner when concurrent payment requests race on the same PENDING booking', async () => {
      const fixture = await createTestEvent({ vipQty: 10 });

      const created = await request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Idempotency-Key', `race-double-pay-${randomUUID()}`)
        .send({
          eventId: fixture.eventId,
          customerName: 'Double Clicker',
          customerEmail: 'double@example.com',
          items: [{ ticketTypeId: fixture.vipId, quantity: 3 }],
        })
        .expect(201);

      const bookingId = created.body.id as string;

      const responses = await Promise.all([
        request(app.getHttpServer())
          .post(`/api/v1/bookings/${bookingId}/pay`)
          .send({ outcome: 'SUCCESS' }),
        request(app.getHttpServer())
          .post(`/api/v1/bookings/${bookingId}/pay`)
          .send({ outcome: 'FAILURE' }),
        request(app.getHttpServer())
          .post(`/api/v1/bookings/${bookingId}/pay`)
          .send({ outcome: 'SUCCESS' }),
      ]);

      const okResponses = responses.filter((r) => r.status === 200);
      const conflictResponses = responses.filter((r) => r.status === 409);

      expect(okResponses).toHaveLength(1);
      expect(conflictResponses).toHaveLength(2);

      const booking = await prisma.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      const vip = await prisma.ticketType.findUniqueOrThrow({
        where: { id: fixture.vipId },
      });

      if (booking.status === BookingStatus.CONFIRMED) {
        expect(vip.availableQuantity).toBe(7);
        expect(vip.reservedQuantity).toBe(0);
        expect(vip.soldQuantity).toBe(3);
      } else {
        expect(booking.status).toBe(BookingStatus.FAILED);
        expect(vip.availableQuantity).toBe(10);
        expect(vip.reservedQuantity).toBe(0);
        expect(vip.soldQuantity).toBe(0);
      }

      await assertInventoryInvariant(fixture.eventId);
    });
  });
});
