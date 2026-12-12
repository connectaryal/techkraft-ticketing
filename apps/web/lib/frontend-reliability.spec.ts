import { afterEach, describe, expect, it, vi } from "vitest"
import type { BookingResponse, EventDetail } from "@workspace/shared"
import {
  ApiClientError,
  createBooking,
  getBookingById,
  getBookings,
  getEventBySlug,
  getEvents,
  payBooking,
} from "./api-client"
import { adaptEventDetail, inferZoneIdFromTierName } from "./event-adapter"
import {
  formatCurrency,
  formatExactCurrency,
  getBookingStatusNote,
} from "./formatters"
import {
  buildBookingAttemptFingerprint,
  generateIdempotencyKey,
} from "./idempotency"
import { hasValidationErrors, validateCustomerInfo } from "./validation"

const SAMPLE_EVENT_DETAIL: EventDetail = {
  id: "evt-1",
  slug: "solstice-sessions-2026",
  title: "Solstice Sessions: Live in Symphony",
  description: "Chamber orchestra live.",
  venue: "Harbor Hall Auditorium",
  location: "Seattle, WA",
  startDate: "2026-10-18T03:00:00.000Z",
  status: "PUBLISHED",
  ticketTypes: [
    {
      id: "tt-vip",
      name: "VIP",
      description: "Mezzanine box seating",
      price: 10000,
      totalQuantity: 100,
      availableQuantity: 42,
    },
    {
      id: "tt-ga",
      name: "General Admission",
      description: "Main floor",
      price: 1000,
      totalQuantity: 1000,
      availableQuantity: 850,
    },
  ],
}

const SAMPLE_BOOKING: BookingResponse = {
  id: "bk-1",
  bookingReference: "TK-2026-ABCD1234",
  status: "PENDING",
  eventId: "evt-1",
  event: {
    id: "evt-1",
    slug: "solstice-sessions-2026",
    title: "Solstice Sessions: Live in Symphony",
    venue: "Harbor Hall Auditorium",
    location: "Seattle, WA",
    startDate: "2026-10-18T03:00:00.000Z",
  },
  customerName: "Jordan Taylor",
  customerEmail: "jordan@example.com",
  totalAmount: 12000,
  expiresAt: "2026-10-18T03:15:00.000Z",
  createdAt: "2026-10-18T03:00:00.000Z",
  items: [
    {
      id: "bi-1",
      ticketTypeId: "tt-vip",
      ticketTypeName: "VIP",
      quantity: 1,
      unitPrice: 10000,
      subtotal: 10000,
    },
    {
      id: "bi-2",
      ticketTypeId: "tt-ga",
      ticketTypeName: "General Admission",
      quantity: 2,
      unitPrice: 1000,
      subtotal: 2000,
    },
  ],
}

describe("Frontend Reliability", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe("Form validation", () => {
    it("flags empty and malformed attendee fields", () => {
      const emptyErrors = validateCustomerInfo({
        fullName: "",
        email: "",
        phone: "",
      })
      expect(hasValidationErrors(emptyErrors)).toBe(true)
      expect(emptyErrors.fullName).toBeDefined()
      expect(emptyErrors.email).toBeDefined()
      expect(emptyErrors.phone).toBeDefined()

      const malformedErrors = validateCustomerInfo({
        fullName: "A",
        email: "not-an-email",
        phone: "123",
      })
      expect(hasValidationErrors(malformedErrors)).toBe(true)
      expect(malformedErrors.fullName).toContain("at least 2")
      expect(malformedErrors.email).toContain("valid email")
      expect(malformedErrors.phone).toContain("valid phone")
    })

    it("accepts valid attendee details", () => {
      const errors = validateCustomerInfo({
        fullName: "Jordan Taylor",
        email: "jordan@example.com",
        phone: "+1 (206) 555-0199",
      })
      expect(hasValidationErrors(errors)).toBe(false)
      expect(errors).toEqual({})
    })
  })

  describe("Duplicate submission prevention & idempotency", () => {
    it("produces identical fingerprints for semantically identical booking attempts", () => {
      const fp1 = buildBookingAttemptFingerprint({
        eventId: "evt-1",
        customerName: "Jordan Taylor",
        customerEmail: "Jordan@Example.com",
        items: [
          { ticketTypeId: "tt-ga", quantity: 2 },
          { ticketTypeId: "tt-vip", quantity: 1 },
        ],
      })
      const fp2 = buildBookingAttemptFingerprint({
        eventId: " evt-1 ",
        customerName: " Jordan Taylor ",
        customerEmail: "jordan@example.com",
        items: [
          { ticketTypeId: "tt-vip", quantity: 1 },
          { ticketTypeId: "tt-ga", quantity: 2 },
        ],
      })
      const fpChanged = buildBookingAttemptFingerprint({
        eventId: "evt-1",
        customerName: "Jordan Taylor",
        customerEmail: "jordan@example.com",
        items: [{ ticketTypeId: "tt-vip", quantity: 2 }],
      })

      expect(fp1).toBe(fp2)
      expect(fp1).not.toBe(fpChanged)
    })

    it("generates unique idempotency keys with bk- prefix", () => {
      const k1 = generateIdempotencyKey()
      const k2 = generateIdempotencyKey()
      expect(k1.startsWith("bk-")).toBe(true)
      expect(k2.startsWith("bk-")).toBe(true)
      expect(k1).not.toBe(k2)
    })
  })

  describe("API client & error handling", () => {
    it("maps network outages to ApiClientError with NETWORK_ERROR", async () => {
      vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
        new TypeError("fetch failed")
      )

      let caught: unknown
      try {
        await getEvents()
      } catch (err) {
        caught = err
      }

      expect(caught).toBeInstanceOf(ApiClientError)
      const apiErr = caught as ApiClientError
      expect(apiErr.isNetworkError).toBe(true)
      expect(apiErr.statusCode).toBe(0)
      expect(apiErr.message).toContain("Unable to connect")
    })

    it("maps HTTP 404, 409, and 400 validation errors accurately", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "Booking not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        })
      )
      await expect(getBookingById("missing")).rejects.toMatchObject({
        statusCode: 404,
        isNotFound: true,
        message: "Booking not found",
      })

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Insufficient availability for VIP" }),
          {
            status: 409,
            headers: { "content-type": "application/json" },
          }
        )
      )
      await expect(
        createBooking(
          {
            eventId: "evt-1",
            customerName: "Jordan Taylor",
            customerEmail: "jordan@example.com",
            items: [{ ticketTypeId: "tt-vip", quantity: 5 }],
          },
          "bk-key-1"
        )
      ).rejects.toMatchObject({
        statusCode: 409,
        isConflict: true,
        message: "Insufficient availability for VIP",
      })

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: ["Idempotency-Key header is required", "Invalid item"],
          }),
          {
            status: 400,
            headers: { "content-type": "application/json" },
          }
        )
      )
      await expect(getBookings()).rejects.toMatchObject({
        statusCode: 400,
        messages: ["Idempotency-Key header is required", "Invalid item"],
      })
    })

    it("throws PARSE_ERROR when API returns unexpected response shape", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ unexpected: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )

      await expect(
        getEventBySlug("solstice-sessions-2026")
      ).rejects.toMatchObject({
        code: "PARSE_ERROR",
      })
    })

    it("sends Idempotency-Key header on createBooking and parses payment response", async () => {
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify(SAMPLE_BOOKING), {
            status: 201,
            headers: { "content-type": "application/json" },
          })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ ...SAMPLE_BOOKING, status: "CONFIRMED" }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            }
          )
        )

      const created = await createBooking(
        {
          eventId: "evt-1",
          customerName: "Jordan Taylor",
          customerEmail: "jordan@example.com",
          items: [{ ticketTypeId: "tt-vip", quantity: 1 }],
        },
        "bk-idem-123"
      )
      expect(created.id).toBe("bk-1")

      const firstCallInit = fetchSpy.mock.calls[0]?.[1]
      expect(
        (firstCallInit?.headers as Record<string, string>)["Idempotency-Key"]
      ).toBe("bk-idem-123")

      const confirmed = await payBooking("bk-1", { outcome: "SUCCESS" })
      expect(confirmed.status).toBe("CONFIRMED")
    })
  })

  describe("Status display, formatters & event adapter", () => {
    it("formats integer cents and renders accurate notes for all booking states", () => {
      expect(formatCurrency(10000)).toBe("$100")
      expect(formatCurrency(5050)).toBe("$50.50")
      expect(formatExactCurrency(12000)).toBe("$120.00")

      expect(getBookingStatusNote("CONFIRMED")).toContain("Payment verified")
      expect(getBookingStatusNote("PENDING")).toContain("temporarily reserved")
      expect(getBookingStatusNote("FAILED")).toContain("released back")
      expect(getBookingStatusNote("EXPIRED")).toContain("expired")
    })

    it("adapts live EventDetail ticket tiers and maps venue zone IDs", () => {
      expect(inferZoneIdFromTierName("VIP")).toBe("vip")
      expect(inferZoneIdFromTierName("Front Row")).toBe("front-row")
      expect(inferZoneIdFromTierName("General Admission")).toBe(
        "general-admission"
      )
      expect(inferZoneIdFromTierName("Balcony")).toBeNull()

      const adapted = adaptEventDetail(SAMPLE_EVENT_DETAIL)
      expect(adapted.id).toBe("evt-1")
      expect(adapted.tiers).toHaveLength(2)
      expect(adapted.tiers[0]?.remaining).toBe(42)
      expect(adapted.tiers[0]?.priceCents).toBe(10000)
    })
  })
})
