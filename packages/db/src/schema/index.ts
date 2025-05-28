import * as agentSchema from "./agent/agent-schema"
import * as actionSchema from "./actions/action-schema"
import * as userSchema from "./user/user-schema"
import * as metricsSchema from "./metrics/metrics-schema"
import * as stripeSchema from "./stripe/subscriptions-schema"
import * as blogSchema from "./blog/blog-schema"
import * as characterSchema from "./character/character-schema"
import * as templateSchema from "./template/template-schema"
import * as businessMetricsSchema from "./user/business-metrics-schema"
import * as userCookiesSchema from "./user/user-cookies-schema"
import * as elizaSchema from "./eliza/eliza-schema"

export {
  agentSchema,
  actionSchema,
  userSchema,
  metricsSchema,
  stripeSchema,
  blogSchema,
  characterSchema,
  templateSchema,
  businessMetricsSchema,
  userCookiesSchema,
  elizaSchema,
}

// Export commonly used tables directly
export const agentsTable = agentSchema.agentsTable
export const actionsTable = actionSchema.actionsTable
export const usersTable = userSchema.usersTable
export const usersOnboardingTable = userSchema.usersOnboardingTable
export const agentMetricsTable = metricsSchema.agentMetricsTable
export const subscriptionsTable = stripeSchema.subscriptionsTable
export const agentTopTweetsTable = metricsSchema.agentTopTweetsTable
export const businessMetricsTable = businessMetricsSchema.businessMetricsTable
export const userCookiesTable = userCookiesSchema.userCookiesTable

export const elizaAgentTable = elizaSchema.elizaAgentTable
export const elizaCacheTable = elizaSchema.elizaCacheTable
export const elizaComponentTable = elizaSchema.elizaComponentTable
export const elizaEmbeddingTable = elizaSchema.elizaEmbeddingTable
export const elizaEntityTable = elizaSchema.elizaEntityTable
export const elizaLogTable = elizaSchema.elizaLogTable
export const elizaMemoryTable = elizaSchema.elizaMemoryTable
export const elizaParticipantTable = elizaSchema.elizaParticipantTable
export const elizaRelationshipTable = elizaSchema.elizaRelationshipTable
export const elizaRoomTable = elizaSchema.elizaRoomTable
export const elizaWorldTable = elizaSchema.elizaWorldTable
export const elizaTaskTable = elizaSchema.elizaTaskTable
