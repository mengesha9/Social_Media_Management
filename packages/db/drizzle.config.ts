import { defineConfig } from "drizzle-kit"
import "./envConfig"
import { config } from "dotenv"

config()

const SCHEMA_ROUTES = [
  "./db/schema/character/character-schema.ts",
  "./db/schema/user/user-schema.ts",
  "./db/schema/agent/agent-schema.ts",
  "./db/schema/template/template-schema.ts",
  "./db/schema/actions/action-schema.ts",
  "./db/schema/metrics/metrics-schema.ts",
  "./db/schema/stripe/subscriptions-schema.ts",
  "./db/schema/blog/blog-schema.ts",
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
