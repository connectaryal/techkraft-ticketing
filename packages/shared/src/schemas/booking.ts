import { z } from "zod"
import { ticketQuantitiesSchema, ticketTierIdSchema } from "./ticket.js"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+]?[\d\s().-]{7,20}$/

export const bookingStatusSchema = z.enum(["CONFIRMED", "PENDING", "FAILED"])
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
