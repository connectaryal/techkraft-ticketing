import { z } from "zod"
import { ticketQuantitiesSchema, ticketTierIdSchema } from "./ticket.js"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+]?[\d\s().-]{7,20}$/

export const bookingStatusSchema = z.enum([
  "CONFIRMED",
  "PENDING",
  "FAILED",
  "EXPIRED",
])
export type BookingStatus = z.infer<typeof bookingStatusSchema>

export const bookingFilterOptionSchema = z.union([
  z.literal("ALL"),
  bookingStatusSchema,
])
export type BookingFilterOption = z.infer<typeof bookingFilterOptionSchema>

export const bookingLineItemSchema = z.object({
  tierId: ticketTierIdSchema,
  tierName: z.string(),
  unitPriceCents: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
})
export type BookingLineItem = z.infer<typeof bookingLineItemSchema>

export const customerInfoSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Enter the ticket holder's full name.")
    .min(2, "Full name must be at least 2 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Enter an email address for ticket delivery.")
    .regex(EMAIL_PATTERN, "Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a phone number for gate updates.")
    .regex(PHONE_PATTERN, "Enter a valid phone number (at least 7 digits)."),
})
export type CustomerInfo = z.infer<typeof customerInfoSchema>

export const customerValidationErrorsSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
})
export type CustomerValidationErrors = z.infer<
  typeof customerValidationErrorsSchema
>

export const bookingRecordSchema = z.object({
  id: z.string(),
  reference: z.string(),
  eventSlug: z.string(),
  eventTitle: z.string(),
  eventDate: z.string(),
  eventTime: z.string(),
  venueName: z.string(),
  city: z.string(),
  status: bookingStatusSchema,
  items: z.array(bookingLineItemSchema),
  subtotalCents: z.number().int().nonnegative(),
  serviceFeeCents: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
  customer: customerInfoSchema,
  createdAtISO: z.string(),
  statusNote: z.string(),
})
export type BookingRecord = z.infer<typeof bookingRecordSchema>

export const bookingRecordListSchema = z.array(bookingRecordSchema)

export const submitBookingInputSchema = z.object({
  eventSlug: z.string().optional(),
  customer: customerInfoSchema,
  simulatedOutcome: bookingStatusSchema,
})
export type SubmitBookingInput = z.infer<typeof submitBookingInputSchema>

export const cartStorageSchema = z.object({
  eventSlug: z.string().optional(),
  quantities: ticketQuantitiesSchema.partial().optional(),
})
export type CartStorage = z.infer<typeof cartStorageSchema>

export const liveCartStorageSchema = z.object({
  eventId: z.string().min(1).nullable().optional(),
  eventSlug: z.string().min(1).nullable().optional(),
  quantities: z.record(z.string(), z.number().int().nonnegative()).optional(),
})
export type LiveCartStorage = z.infer<typeof liveCartStorageSchema>

export const apiBookingStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "FAILED",
  "EXPIRED",
])
export type ApiBookingStatus = z.infer<typeof apiBookingStatusSchema>

export const idempotencyKeyHeaderSchema = z
  .string({ error: "Idempotency-Key header is required" })
  .trim()
  .min(1, "Idempotency-Key header is required")
  .max(255, "Idempotency-Key header must be at most 255 characters")

export const createBookingItemSchema = z.strictObject({
  ticketTypeId: z.string().trim().min(1, "ticketTypeId is required"),
  quantity: z
    .number()
    .int("quantity must be an integer")
    .positive("quantity must be greater than 0")
    .max(50, "quantity cannot exceed 50 per ticket type"),
})
export type CreateBookingItemInput = z.infer<typeof createBookingItemSchema>

export const createBookingSchema = z.strictObject({
  eventId: z.string().trim().min(1, "eventId is required"),
  customerName: z
    .string()
    .trim()
    .min(2, "customerName must be at least 2 characters")
    .max(120, "customerName must be at most 120 characters"),
  customerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .regex(EMAIL_PATTERN, "customerEmail must be a valid email address"),
  items: z
    .array(createBookingItemSchema)
    .min(1, "At least one ticket item is required")
    .refine(
      (items) =>
        new Set(items.map((item) => item.ticketTypeId)).size === items.length,
      {
        message: "Duplicate ticketTypeId values are not allowed",
      }
    ),
})
export type CreateBookingInput = z.infer<typeof createBookingSchema>

export const bookingResponseItemSchema = z.object({
  id: z.string(),
  ticketTypeId: z.string(),
  ticketTypeName: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().positive(),
  subtotal: z.number().int().positive(),
})
export type BookingResponseItem = z.infer<typeof bookingResponseItemSchema>

export const bookingEventSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  venue: z.string(),
  location: z.string(),
  startDate: z.union([z.date(), z.string()]),
})
export type BookingEventSummary = z.infer<typeof bookingEventSummarySchema>

export const bookingResponseSchema = z.object({
  id: z.string(),
  bookingReference: z.string(),
  status: apiBookingStatusSchema,
  eventId: z.string(),
  event: bookingEventSummarySchema.optional(),
  customerName: z.string(),
  customerEmail: z.string(),
  totalAmount: z.number().int().positive(),
  expiresAt: z.union([z.date(), z.string()]).nullable(),
  createdAt: z.union([z.date(), z.string()]),
  items: z.array(bookingResponseItemSchema),
})
export type BookingResponse = z.infer<typeof bookingResponseSchema>

export const bookingListResponseSchema = z.array(bookingResponseSchema)
export type BookingListResponse = z.infer<typeof bookingListResponseSchema>

export const paymentSimulationOutcomeSchema = z.enum(["SUCCESS", "FAILURE"])
export type PaymentSimulationOutcome = z.infer<
  typeof paymentSimulationOutcomeSchema
>

export const simulatePaymentSchema = z.strictObject({
  outcome: paymentSimulationOutcomeSchema,
})
export type SimulatePaymentInput = z.infer<typeof simulatePaymentSchema>
