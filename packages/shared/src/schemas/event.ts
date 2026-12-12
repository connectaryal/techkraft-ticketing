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
