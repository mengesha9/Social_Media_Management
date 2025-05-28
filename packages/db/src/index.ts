import { config } from 'dotenv';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

config();

// Global declaration to maintain a singleton connection
declare global {
  var postgresClient: ReturnType<typeof postgres> | undefined;
}

const dbUrl = process.env.DATABASE_URL;

if (!dbUrl) {
  throw new Error('DATABASE_URL is not set');
}

// Create a connection pool with max connections
const getClient = () => {
  if (process.env.NODE_ENV === 'production') {
    // In production, we create a new connection for each request
    return postgres(dbUrl, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    });
  }

  // In development, reuse the connection across hot reloads
  if (!global.postgresClient) {
    global.postgresClient = postgres(dbUrl, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    });
  }

  return global.postgresClient;
};

// Export the db instance directly
export const db = drizzle(getClient(), { schema });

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
} from 'drizzle-orm';

// Export schema tables
export const {
  usersTable,
  agentsTable,
  actionsTable,

  elizaAgentTable,

  usersOnboardingTable,
  agentMetricsTable,
  subscriptionsTable,
  agentTopTweetsTable,
  agentAuthTable,
  agentBackgroundDataTable,
  agentBehaviorLimitsTable,
  charactersTable,
  actionStatusEnum,
  actionTypeEnum,
  businessMetricsTable,
  onboardingProcessTable,
  businessGoalsTable,
  userEmailFooterTable,
  userCookiesTable,

  elizaCacheTable,
  elizaComponentTable,
  elizaEmbeddingTable,
  elizaEntityTable,
  elizaLogTable,
  elizaMemoryTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaWorldTable,
  elizaTaskTable,
} = schema;

// Add cleanup handler for proper connection closing
if (process.env.NODE_ENV !== 'production') {
  // Handle Next.js fast refresh and server restarts
  process.on('beforeExit', () => {
    if (global.postgresClient) {
      global.postgresClient.end();
    }
  });
}
