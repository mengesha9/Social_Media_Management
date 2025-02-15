import { config } from "dotenv"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "@/db/schema"

// make sure when adding new schema files to the schema folder, you add them to the SCHEMA_ROUTES array in drizzle.config.ts

config({ path: ".env.local" }) // or .env.local

const client = postgres(process.env.DATABASE_URL!)
export const db = drizzle({ client, schema })
