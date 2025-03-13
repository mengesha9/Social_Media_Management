import "./envConfig"
import { defineConfig } from "drizzle-kit"

const SCHEMA_ROUTES = [
  "./src/db/schema/character/character-schema.ts",
  "./src/db/schema/user/user-schema.ts",
  "./src/db/schema/agent/agent-schema.ts",
  "./src/db/schema/template/template-schema.ts",
  "./src/db/schema/article/article-schema.ts",
  "./src/db/schema/actions/action-schema.ts",
  "./src/db/schema/metrics/metrics-schema.ts",
  "./src/db/schema/stripe/subscriptions-schema.ts",
  "./src/db/schema/blog/blog-schema.ts",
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
