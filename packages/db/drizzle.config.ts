import { defineConfig } from "drizzle-kit"

import { config } from "dotenv"

config()

const SCHEMA_ROUTES = [
  "./src/schema/character/character-schema.ts",
  "./src/schema/user/user-schema.ts",
  "./src/schema/agent/agent-schema.ts",
  "./src/schema/template/template-schema.ts",
  "./src/schema/actions/action-schema.ts",
  "./src/schema/metrics/metrics-schema.ts",
  "./src/schema/stripe/subscriptions-schema.ts",
  "./src/schema/blog/blog-schema.ts",
  "./src/schema/user/business-metrics-schema.ts",
  "./src/schema/user/user-cookies-schema.ts",
  "./src/schema/eliza/eliza-schema.ts",
]

export default defineConfig({
  schema: SCHEMA_ROUTES,
  out: "./supabase/migrations",
  dialect: "postgresql",
  schemaFilter: ["public"],
  tablesFilter: "*",
  migrations: {
    prefix: "timestamp",
    table: "__drizzle_migrations__",
    schema: "public",
  },

  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
