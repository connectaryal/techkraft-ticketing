import { z } from "zod"

export const ticketTierIdSchema = z.enum([
  "vip",
  "front-row",
  "general-admission",
])
export type TicketTierId = z.infer<typeof ticketTierIdSchema>

export const ticketTierSchema = z.object({
  id: ticketTierIdSchema,
  name: z.string(),
  priceCents: z.number().int().nonnegative(),
  totalCapacity: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  maxPerOrder: z.number().int().positive(),
  sectionLabel: z.string(),
  description: z.string(),
  perks: z.array(z.string()),
})
export type TicketTier = z.infer<typeof ticketTierSchema>

export const ticketQuantitiesSchema = z.object({
  vip: z.number().int().nonnegative(),
  "front-row": z.number().int().nonnegative(),
  "general-admission": z.number().int().nonnegative(),
})
export type TicketQuantities = z.infer<typeof ticketQuantitiesSchema>
