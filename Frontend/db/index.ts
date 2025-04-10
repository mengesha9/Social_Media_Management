// import * as schema from "@/db/schema"
// import { config } from "dotenv"
// import { drizzle } from "drizzle-orm/postgres-js"
// import postgres from "postgres"

// // make sure when adding new schema files to the schema folder, you add them to the SCHEMA_ROUTES array in drizzle.config.ts

// config({ path: ".env" }) // or .env.local

// // Global declaration to maintain a singleton connection
// declare global {
//   var postgresClient: ReturnType<typeof postgres> | undefined
// }

// // Create a connection pool with max connections
// const getClient = () => {
//   if (process.env.NODE_ENV === "production") {
//     // In production, we create a new connection for each request
//     return postgres(process.env.DATABASE_URL!, {
//       max: 10, // Limit max connections
//       idle_timeout: 30, // Close connections after 30 seconds of inactivity
//       prepare: false, // Disable prepared statements for better performance
//     })
//   }

//   // In development, reuse the connection across hot reloads
//   if (!global.postgresClient) {
//     global.postgresClient = postgres(process.env.DATABASE_URL!, {
//       max: 10, // Limit max connections
//       idle_timeout: 30, // Close connections after 30 seconds of inactivity
//       prepare: false, // Disable prepared statements for better performance
//     })
//   }

//   return global.postgresClient
// }

// // Get client from the pool
// const client = getClient()
// export const db = drizzle({ client, schema })

// // Add cleanup handler for proper connection closing
// if (process.env.NODE_ENV !== "production") {
//   // Handle Next.js fast refresh and server restarts
//   process.on("beforeExit", () => {
//     if (global.postgresClient) {
//       global.postgresClient.end()
//     }
//   })
// }

// gonna test this to see if it fixeds
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
async function main() {
  // Disable prefetch as it is not supported for "Transaction" pool mode
  const client = postgres(process.env.DATABASE_URL!, { prepare: false })
  const db = drizzle({ client })
}
main()
