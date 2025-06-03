import { defineConfig } from "drizzle-kit"

import { config } from "dotenv"

config()

const SCHEMA_ROUTES = [
  "./src/schema/actions/action-schema.ts",
  "./src/schema/admin-dashboard/process-schema.ts",
  "./src/schema/character/character-schema.ts",
  "./src/schema/eliza/eliza-schema.ts",
  "./src/schema/metrics/metrics-schema.ts",
  "./src/schema/tracking/blog-schema.ts",
  "./src/schema/tracking/blog-relations.ts",
  "./src/schema/tracking/business-tracking-schema.ts",
  "./src/schema/tracking/inbound-contact-schema.ts",
  "./src/schema/tracking/newsletter-schema.ts",
  "./src/schema/tracking/blog-schema.ts",
  "./src/schema/tracking/user-tracking-schema.ts",
  "./src/schema/user/user-schema.ts",
]

let dbUrl = process.env.DATABASE_URL
let feDbUrl = process.env.FE_DATABASE_URL

if (!dbUrl || !feDbUrl) {
  throw new Error("DATABASE_URL or FE_DATABASE_URL is not set")
}

let usingDbUrl = ""
if (feDbUrl) {
  usingDbUrl = feDbUrl
} else {
  usingDbUrl = dbUrl
}

export default defineConfig({
  schema: SCHEMA_ROUTES,
  // out: "./supabase/migrations",
  out: "../../Frontend/supabase/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  tablesFilter: "*",
  migrations: {
    prefix: "timestamp",
    table: "__drizzle_migrations__",
    schema: "public",
  },

  dbCredentials: {
    url: usingDbUrl,
  },
})
