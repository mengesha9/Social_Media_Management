import * as actionSchema from "./actions/action-schema";
import * as userSchema from "./user/user-schema";
import * as metricsSchema from "./metrics/metrics-schema";
import * as characterSchema from "./character/character-schema";
import * as elizaSchema from "./eliza/eliza-schema";
import * as processSchema from "./admin-dashboard/process-schema";
import * as inboundContactSchema from "./tracking/inbound-contact-schema";
import * as userTrackingSchema from "./tracking/user-tracking-schema";
import * as businessTrackingSchema from "./tracking/business-tracking-schema";
import * as newsletterSchema from "./tracking/newsletter-schema";
import * as parsedDocumentsSchema from "./tracking/parsed-documents-schema";
import * as blogSchema from "./tracking/blog-schema";
import * as tweetDumpSchema from "./dumps/tweet-dump-schema";
import * as postFeedbackSchema from "./tracking/post-feedback-schema";

export {
  actionSchema,
  userSchema,
  metricsSchema,
  characterSchema,
  elizaSchema,
  processSchema,
  inboundContactSchema,
  newsletterSchema,
  userTrackingSchema,
  businessTrackingSchema,
  parsedDocumentsSchema,
  blogSchema,
  tweetDumpSchema,
  postFeedbackSchema,
};

export const actionsTable = actionSchema.actionsTable;
export const actionStatusEnum = actionSchema.actionStatusEnum;
export const actionTypeEnum = actionSchema.actionTypeEnum;

export const processTable = processSchema.processTable;

export const charactersTable = characterSchema.charactersTable;
export const elizaAgentTable = elizaSchema.elizaAgentTable;
export const elizaCacheTable = elizaSchema.elizaCacheTable;
export const elizaComponentTable = elizaSchema.elizaComponentTable;
export const elizaEmbeddingTable = elizaSchema.elizaEmbeddingTable;
export const elizaEntityTable = elizaSchema.elizaEntityTable;
export const elizaLogTable = elizaSchema.elizaLogTable;
export const elizaMemoryTable = elizaSchema.elizaMemoryTable;
export const elizaParticipantTable = elizaSchema.elizaParticipantTable;
export const elizaRelationshipTable = elizaSchema.elizaRelationshipTable;
export const elizaRoomTable = elizaSchema.elizaRoomTable;
export const elizaTaskTable = elizaSchema.elizaTaskTable;
export const elizaWorldTable = elizaSchema.elizaWorldTable;

export const agentMetricsTable = metricsSchema.agentMetricsTable;
export const agentTopTweetsTable = metricsSchema.agentTopTweetsTable;

export const businessesTable = businessTrackingSchema.businessesTable;
export const businessFinancialsTable =
  businessTrackingSchema.businessFinancialsTable;

export const inboundContactTable = inboundContactSchema.inboundContactTable;

export const newsletterTable = newsletterSchema.newsletterTable;
export const parsedDocumentsTable = parsedDocumentsSchema.parsedDocumentsTable;
export const blogTable = blogSchema.blogTable;
export const blogRedirectsTable = blogSchema.blogRedirectsTable;

export const userTrackingTable = userTrackingSchema.userTrackingTable;

export const usersTable = userSchema.usersTable;

export const tweetDumpTable = tweetDumpSchema.tweetDumpTable;

export const postFeedbackTable = postFeedbackSchema.postFeedbackTable;
