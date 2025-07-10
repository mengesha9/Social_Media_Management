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
const getClient = () => {
  if (process.env.NODE_ENV === "production") {
    // In production, we create a new connection for each request
    return postgres(usingDbUrl, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    })
  }

  // In development, reuse the connection across hot reloads
  if (!global.postgresClient) {
    global.postgresClient = postgres(usingDbUrl, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    })
  }

  return global.postgresClient
}

// Export the db instance directly
export const db = drizzle({ client: getClient(), schema })

// Export drizzle-orm functions to ensure same instance is used
export {
  and,
  between,
  count,
  desc,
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
  asc,
  sql,
  cosineDistance,
  type InferSelectModel,
  type SQL,
} from "drizzle-orm"

// Export schema tables
export const {
  actionsTable,
  actionStatusEnum,
  actionTypeEnum,

  processTable,

  charactersTable,

  notifiedTasksTable,
  crmContactsTable,
  crmCompaniesTable,
  crmActivitiesTable,
  crmSyncLogsTable,
  crmContactLifecycleHistoryTable,
  lifecycleStageEnum,

  // elizaAgentTable,
  // elizaCacheTable,
  // elizaComponentTable,
  // elizaEmbeddingTable,
  // elizaEntityTable,
  // elizaLogTable,
  // elizaMemoryTable,
  // elizaParticipantTable,
  // elizaRelationshipTable,
  // elizaRoomTable,
  // elizaTaskTable,
  // elizaWorldTable,

  agentMetricsTable,
  agentTopTweetsTable,

  businessesTable,
  businessFinancialsTable,

  inboundContactTable,

  newsletterTable,
  blogTable,

  userTrackingTable,

  usersTable,
  userProxyTable,

  tweetDumpTable,

  postFeedbackTable,
  postFeedbackDisplayTable,

  onboardingTable,
  agentFeedbackTable,

  // Fireflies Admin Dashboard tables
  firefliesUsersTable,
  userConversationsDailyTable,
  teamAnalyticsDailyTable,
  meetingsTable,

  // Cal.com integration tables
  calBookingsTable,
  calWebhookLogsTable,
  bookingStatusEnum,

  userPreferences,

  // Errors
  agentErrorsTable,

  // Sigma tables
  agentsTable,
  agentClientEnum,
  agentSettingsTable,
  memoryTypeEnum,
  memoriesTable,
  agentLogsTable,
  credentialsTable,
  cacheTable,
  agentLocksTable,
  agentCoordinationTable,
  agentUserLogsTable,
} = schema

export type {
  GenerationStepData,
  ScrapingStepData,
  BusinessFile,
  RefinementProgressObject,
} from "./schema/onboarding/onboarding-schema"

export type {
  AgentCredentials,
  TwitterCredentials,
  LinkedInCredentials,
  AgentSettings,
  TwitterAgentSettings,
  LinkedinAgentSettings,
  MemoryContent,
  MemoryFeedback,
  MemoryContext,
  MemoryType,
} from "./schema/sigma/sigma-schema"

export type * from "./schema/actions/action-types"
export type * from "./schema/sigma/sigma-types"

export type { AnalyticsCardViewOptions } from "./schema/user/user-schema"

export type { MessageExample } from "./types/agent"

export type { AgentError } from "./schema/errors/errors-schema"

// Add cleanup handler for proper connection closing
// Handle Next.js fast refresh and server restarts
if (process.env.NODE_ENV !== "production") {
  process.on("beforeExit", () => {
    if (global.postgresClient) {
      global.postgresClient.end()
    }
  })
}
