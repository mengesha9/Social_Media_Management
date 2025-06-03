import { config } from "dotenv"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "./schema"

config()

// Global declaration to maintain a singleton connection
declare global {
  var postgresClient: ReturnType<typeof postgres> | undefined
}

let dbUrl = process.env.DATABASE_URL
let transDbUrl = process.env.TRANSACTION_DATABASE_URL

let usingDbUrl: string | undefined = ""
if (transDbUrl) {
  usingDbUrl = transDbUrl
} else {
  usingDbUrl = dbUrl
}

if (!usingDbUrl) {
  throw new Error("DATABASE_URL is not set")
}

// Create a connection pool with max connections
// const getClient = () => {
//   if (process.env.NODE_ENV === "production") {
//     // In production, we create a new connection for each request
//     return postgres(usingDbUrl, {
//       max: 10, // Limit max connections
//       idle_timeout: 30, // Close connections after 30 seconds of inactivity
//       prepare: false, // Disable prepared statements for better performance
//     })
//   }

//   // In development, reuse the connection across hot reloads
//   if (!global.postgresClient) {
//     global.postgresClient = postgres(usingDbUrl, {
//       max: 10, // Limit max connections
//       idle_timeout: 30, // Close connections after 30 seconds of inactivity
//       prepare: false, // Disable prepared statements for better performance
//     })
//   }

//   return global.postgresClient
// }

const client = postgres(usingDbUrl, { prepare: false })
// Export the db instance directly
export const db = drizzle({ client, schema })

// Export drizzle-orm functions to ensure same instance is used
export {
  and,
  between,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  lte,
  not,
  notInArray,
  or,
  type InferSelectModel,
} from "drizzle-orm"

// Export schema tables
export const {
  actionsTable,

  processTable,

  charactersTable,

  elizaAgentTable,
  elizaCacheTable,
  elizaComponentTable,
  elizaEmbeddingTable,
  elizaEntityTable,
  elizaLogTable,
  elizaMemoryTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaTaskTable,
  elizaWorldTable,

  agentTweetDataDumpTable,
  agentMetricsTable,
  ongoingAgentRuntimeSessionsTable,
  agentRuntimeSessionsTable,
  agentTopTweetsTable,

  businessesTable,
  businessFinancialsTable,

  inboundContactTable,

  newsletterTable,
  blogTable,

  userTrackingTable,

  usersTable,
} = schema

// Export types
export type { BusinessFile } from "./schema/tracking/business-tracking-schema"

// Add cleanup handler for proper connection closing
if (process.env.NODE_ENV !== "production") {
  // Handle Next.js fast refresh and server restarts
  process.on("beforeExit", () => {
    if (global.postgresClient) {
      global.postgresClient.end()
    }
  })
}
