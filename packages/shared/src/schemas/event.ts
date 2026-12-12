import { z } from "zod"
import { ticketTierSchema } from "./ticket.js"

export const eventScheduleItemSchema = z.object({
  time: z.string(),
  title: z.string(),
  detail: z.string(),
})
export type EventScheduleItem = z.infer<typeof eventScheduleItemSchema>

export const eventHighlightSchema = z.object({
  title: z.string(),
  detail: z.string(),
})
export type EventHighlight = z.infer<typeof eventHighlightSchema>

export const eventStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "SOLD_OUT",
  "CANCELLED",
  "COMPLETED",
])
export type EventStatus = z.infer<typeof eventStatusSchema>

export const eventSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "slug is required")
    .max(120, "slug must be at most 120 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "slug must be a valid lowercase kebab-case identifier"
    ),
})
export type EventSlugParam = z.infer<typeof eventSlugParamSchema>

export const ticketTypeAvailabilitySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number().int().positive(),
  totalQuantity: z.number().int().nonnegative(),
  availableQuantity: z.number().int().nonnegative(),
})
export type TicketTypeAvailability = z.infer<
  typeof ticketTypeAvailabilitySchema
>

export const eventSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  venue: z.string(),
  location: z.string(),
  startDate: z.union([z.date(), z.string()]),
  status: eventStatusSchema,
})
export type EventSummary = z.infer<typeof eventSummarySchema>

export const eventSummaryListSchema = z.array(eventSummarySchema)

export const eventDetailSchema = eventSummarySchema.extend({
  ticketTypes: z.array(ticketTypeAvailabilitySchema),
})
export type EventDetail = z.infer<typeof eventDetailSchema>

export const concertEventSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string(),
  artist: z.string(),
  supportActs: z.array(z.string()),
  dateISO: z.string(),
  displayDate: z.string(),
  dayOfWeek: z.string(),
  doorsTime: z.string(),
  showTime: z.string(),
  venueName: z.string(),
  venueAddress: z.string(),
  city: z.string(),
  heroImage: z.string(),
  venueImage: z.string(),
  description: z.string(),
  extendedDescription: z.string(),
  highlights: z.array(eventHighlightSchema),
  schedule: z.array(eventScheduleItemSchema),
  venueNotes: z.array(z.string()),
  tiers: z.array(ticketTierSchema),
})
export type ConcertEvent = z.infer<typeof concertEventSchema>
