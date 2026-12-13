import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { createPrismaClient, EventStatus } from "./index.js"

const envPath = resolve(process.cwd(), ".env")
if (existsSync(envPath)) {
  process.loadEnvFile(envPath)
}

const SAMPLE_CONCERT = {
  slug: "solstice-sessions-2026",
  title: "Solstice Sessions: Live in Symphony",
  description:
    "An intimate evening pairing analog electronics with an 18-piece chamber orchestra, staged in the round inside Seattle's Harbor Hall Auditorium.",
  venue: "Harbor Hall Auditorium",
  location: "Seattle, WA",
  startDate: new Date("2026-10-17T20:00:00-07:00"),
  status: EventStatus.PUBLISHED,
}

const SAMPLE_TICKET_TYPES = [
  {
    name: "VIP",
    description:
      "Reserved elevated mezzanine box seating with private West Entrance check-in and pre-show acoustic lounge access.",
    price: 10000,
    totalQuantity: 100,
  },
  {
    name: "Front Row",
    description:
      "Closest reserved orchestra seats in Rows A–D directly facing the ensemble with unobstructed stage sightlines.",
    price: 5000,
    totalQuantity: 300,
  },
  {
    name: "General Admission",
    description:
      "Open standing main floor and first-come upper gallery seating with full access to main concourse bars.",
    price: 1000,
    totalQuantity: 1000,
  },
] as const

async function main() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRODUCTION_SEED !== "true"
  ) {
    throw new Error(
      "Refusing to run database seed in production. Set ALLOW_PRODUCTION_SEED=true only if you intentionally want to upsert sample catalog records."
    )
  }

  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run the database seed.")
  }

  const prisma = createPrismaClient(databaseUrl)

  try {
    const event = await prisma.event.upsert({
      where: { slug: SAMPLE_CONCERT.slug },
      update: {
        title: SAMPLE_CONCERT.title,
        description: SAMPLE_CONCERT.description,
        venue: SAMPLE_CONCERT.venue,
        location: SAMPLE_CONCERT.location,
        startDate: SAMPLE_CONCERT.startDate,
        status: SAMPLE_CONCERT.status,
      },
      create: SAMPLE_CONCERT,
    })

    for (const tier of SAMPLE_TICKET_TYPES) {
      await prisma.ticketType.upsert({
        where: {
          eventId_name: {
            eventId: event.id,
            name: tier.name,
          },
        },
        update: {
          description: tier.description,
          price: tier.price,
        },
        create: {
          eventId: event.id,
          name: tier.name,
          description: tier.description,
          price: tier.price,
          totalQuantity: tier.totalQuantity,
          availableQuantity: tier.totalQuantity,
          reservedQuantity: 0,
          soldQuantity: 0,
        },
      })
    }

    const seededTiers = await prisma.ticketType.findMany({
      where: { eventId: event.id },
      orderBy: { price: "desc" },
    })

    console.log(
      `Seeded event "${event.title}" (${event.slug}) with ${seededTiers.length} ticket types:`
    )
    for (const tier of seededTiers) {
      console.log(
        `  - ${tier.name}: $${(tier.price / 100).toFixed(2)} (${tier.availableQuantity}/${tier.totalQuantity} available)`
      )
    }
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error("Failed to seed database:", error)
  process.exit(1)
})
