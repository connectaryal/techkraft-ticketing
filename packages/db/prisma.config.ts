import { existsSync } from "node:fs"
import { defineConfig } from "prisma/config"

// Load packages/db/.env for Prisma CLI commands (migrate, studio) when present.
if (existsSync(".env")) {
  process.loadEnvFile(".env")
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node dist/seed.js",
  },
  datasource: {
    // Optional so `prisma generate` works without a database.
    // Migration commands fail with a clear error when it is missing.
    url: process.env.DATABASE_URL,
  },
})
