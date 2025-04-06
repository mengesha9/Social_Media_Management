import * as schema from "@/new-src/db/schema"
import { config } from "dotenv"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import { getServerEnvVar } from "../utils/env"

// make sure when adding new schema files to the schema folder, you add them to the SCHEMA_ROUTES array in drizzle.config.ts

config({ path: ".env" }) // or .env.local

const NODE_ENV = await getServerEnvVar("NODE_ENV")
const DATABASE_URL = await getServerEnvVar("DATABASE_URL")

// Global declaration to maintain a singleton connection
declare global {
  // eslint-disable-next-line no-var
  var postgresClient: ReturnType<typeof postgres> | undefined
}

// Create a connection pool with max connections
const getClient = async () => {
  if (NODE_ENV === "production") {
    // In production, we create a new connection for each request
    return postgres(DATABASE_URL, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    })
  }

  // In development, reuse the connection across hot reloads
  if (!global.postgresClient) {
    global.postgresClient = postgres(DATABASE_URL, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    })
  }

  return global.postgresClient
}

// Get client from the pool
const client = await getClient()
export const db = drizzle({ client, schema })

// Add cleanup handler for proper connection closing
if (NODE_ENV !== "production") {
  // Handle Next.js fast refresh and server restarts
  process.on("beforeExit", () => {
    if (global.postgresClient) {
      global.postgresClient.end()
    }
  })
}
