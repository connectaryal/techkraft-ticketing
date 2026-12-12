import { z } from "zod"

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  timestamp: z.string(),
})
export type HealthResponse = z.infer<typeof healthResponseSchema>

export const databaseHealthResponseSchema = z.object({
  status: z.enum(["ok", "error"]),
  service: z.string(),
  database: z.enum(["connected", "disconnected"]),
  timestamp: z.string(),
})
export type DatabaseHealthResponse = z.infer<
  typeof databaseHealthResponseSchema
>
