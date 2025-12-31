import { config } from "dotenv"
import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "./schema"

config({ path: "../.env" })

// Global declaration to maintain a singleton connection
declare global {
  var postgresClient: ReturnType<typeof postgres> | undefined
}

const dbUrl = process.env.DATABASE_URL

if (!dbUrl) {
  throw new Error("DATABASE_URL is not set")
}

// Create a connection pool with max connections
const getClient = () => {
  if (process.env.NODE_ENV === "production") {
    // In production, we create a new connection for each request
    return postgres(dbUrl, {
      max: 10, // Limit max connections
      idle_timeout: 30, // Close connections after 30 seconds of inactivity
      prepare: false, // Disable prepared statements for better performance
    })
  }

  // In development, reuse the connection across hot reloads
  if (!global.postgresClient) {
    global.postgresClient = postgres(dbUrl, {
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
  arrayContains,
  asc,
  between,
  cosineDistance,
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
  ne,
  not,
  notInArray,
  or,
  sql,
  type InferSelectModel,
  type SQL,
} from "drizzle-orm"

// Export schema tables
export const {
  actionsTable,
  actionStatusEnum,
  actionTypeEnum,
  reviewLinkStatusEnum,
  reviewFeedbackTypeEnum,

  charactersTable,

  notifiedTasksTable,
  crmContactsTable,
  crmCompaniesTable,
  crmActivitiesTable,
  crmSyncLogsTable,
  crmContactLifecycleHistoryTable,
  lifecycleStageEnum,

  agentMetricsTable,
  agentTopTweetsTable,

  businessesTable,
  businessFinancialsTable,

  inboundContactTable,

  newsletterTable,
  blogTable,

  usersTable,
  userMetadataTable,
  userMediaTable,

  tweetDumpTable,

  postFeedbackTable,
  postFeedbackDisplayTable,

  onboardingTable,
  agentFeedbackTable,

  // Cal.com integration tables
  calBookingsTable,
  calWebhookLogsTable,
  bookingStatusEnum,

  // Meeting Assignment tables
  meetingAssignmentsTable,
  meetingsTable,
  assignmentStatusEnum,
  assignmentTypeEnum,

  // Contact Linking tables
  contactLinksTable,
  contactTypeEnum,

  userPreferences,

  // Errors
  agentErrorsTable,

  // Sigma tables
  agentsTable,
  dailyTopicsTable,
  agentClientEnum,
  agentSettingsTable,
  memoriesTable,
  agentLogsTable,
  credentialsTable,
  oauthTokensTable,
  quotaUsageTable,
  cacheTable,
  agentLocksTable,
  agentCoordinationTable,
  agentUserLogsTable,
  cadenceSnapshotsTable,
  webhookEventsTable,
  imageUploadsTable,
  documentUploadsTable,
  videoUploadsTable,
  dmListsTable,
  dmTargetsTable,

  // Linkedin Dumps
  linkedinPostDumpTable,
  linkedinAuthorDumpTable,
  linkedinKeywordSearchesTable,
  linkedinPostPoolUsageTable,
  linkedinScrapeJobsTable,
  linkedinScrapeLogsTable,

  // Support
  supportTable,

  // Slack Connect
  slackConnectInvitationsTable,

  // Notifications
  notificationPreferencesTable,
  sentNotificationsTable,

  // Retention
  retentionEmailsTable,

  // Reports
  dailyReportsTable,

  // Flowglad
  flowgladCheckoutsTable,

  // Linkedin
  linkedinProfilesTable,

  // Lead Magnet / Brand Audit
  brandAuditsTable,
  brandAuditAnalyticsTable,
  brandAuditStatusEnum,
  brandAuditPlatformEnum,

  // Leads
  leadsTable,
  leadEnrichmentJobsTable,
  leadEnrichmentStatusEnum,
  leadSourceEnum,

  // Twitter
  twitterUserTable,

  // Scheduling
  scheduledPostsTable,
  scheduledPostStatusEnum,

  // Timeline Pooling
  timelinePoolTable,
  hotRefreshTrackingTable,

  // Community Engagement
  communityPostsTable,
  communityEngagementsTable,

  // Auto-Reply Engagement
  incomingRepliesTable,
  userEngagementPreferencesTable,

  // Review Links
  reviewLinksTable,
  reviewLinkActionsTable,
  reviewFeedbackTable,

  // Follow/Unfollow System
  followSettingsTable,
  followActivityTable,
  followCandidatesTable,
  followSimilarAccountsTable,
  followPolicyEnum,
  followModeEnum,
  followStatusEnum,
  followSourceEnum,
  candidateStatusEnum,

  // Tone Variant System
  tonePresetsTable,
  toneAnalyticsTable,

  // Agency
  agencyTable,
  agencyBucketsTable,
  agencyJoinRequestsTable,
  bucketToUsersTable,
  agencyUserRolesTable,
  agencyInvitesTable,
  agencyTeamMemberInvitesTable,
  agencyInviteTypeEnum,
  agencyInviteStatusEnum,
  clientAgentAccessTable,

  // Referral System
  referralCodesTable,
  referralsTable,
  referralRewardsTable,
  referralTierConfigTable,
  referralStatusEnum,
  rewardTypeEnum,
  rewardStatusEnum,
  referralTierEnum,
} = schema

// Direct export of actionClassificationsTable to ensure it's available
export { actionClassificationsTable } from "./schema/actions/action-classification-schema"

export type AgentClient = (typeof agentClientEnum.enumValues)[number]

export type { BusinessFile, ProgressData } from "./schema/onboarding/onboarding-schema"

export type {
  AssignmentStatus,
  AssignmentType,
  MeetingAssignment,
  NewMeetingAssignment,
} from "./schema/crm/meeting-assignment-schema"

export type {
  LinkedinAuthorEducation,
  LinkedinAuthorExperience,
} from "./schema/dumps/linkedin-dump-schema"

export type { ContactLink, ContactType, NewContactLink } from "./schema/crm/contact-links-schema"

export type {
  AgentCredentials,
  AgentSettings,
  BehaviorEnum,
  CadenceDayPreference,
  CadenceHourBlockPreference,
  CadenceSnapshot,
  CadenceTypeDistribution,
  KnowledgeGroundingConfig,
  KnowledgeGroundingMode,
  LinkedinAgentSettings,
  LinkedInCredentials,
  MemoryAction,
  MemoryFeedback,
  MemoryStatus,
  RedditAgentSettings,
  RedditCredentialsOAuth,
  TwitterAgentSettings,
  TwitterCredentials,
  TwitterCredentialsOAuth,
} from "./schema/sigma/sigma-schema"

export type { ActionClassification } from "./schema/actions/action-classification-schema"
export { classifyAction } from "./utils/action-classifier"
export type { ActionClassificationResult } from "./utils/action-classifier"

export type * from "./schema/actions/action-types"
export type * from "./schema/sigma/sigma-types"
export type * from "./schema/tracking/slack-invitation-schema"

export type { DocumentSummary } from "./schema/documents/documents-schema"
export type { ImageSummary } from "./schema/images/images-schema"
export type { VideoSummary } from "./schema/videos/videos-schema"

export type { AnalyticsCardViewOptions } from "./schema/user/user-schema"

export type { MessageExample } from "./types/agent"

export type { AgentError } from "./schema/errors/errors-schema"

export type { DailyReport, NewDailyReport } from "./schema/reports/daily-reports-schema"

export type { BrandAudit, NewBrandAudit } from "./schema/lead-magnet/brand-audit-schema"
export type { FrequencyConfig } from "./schema/scheduling/scheduling-schema"

export type {
  FollowActivity,
  FollowCandidate,
  FollowSettings,
  FollowSimilarAccount,
  NewFollowActivity,
  NewFollowCandidate,
  NewFollowSettings,
  NewFollowSimilarAccount,
} from "./schema/growth/follow-schema"

export type { PooledTweet, RateLimitInfo } from "./schema/timeline/timeline-pool-schema"

export type {
  EngagementMetrics,
  PlatformOverrides,
  ToneAttributes,
  ToneDistribution,
  ToneLabel,
} from "./schema/tone/tone-schema"

// Add cleanup handler for proper connection closing
// Handle Next.js fast refresh and server restarts
if (process.env.NODE_ENV !== "production") {
  process.on("beforeExit", () => {
    if (global.postgresClient) {
      global.postgresClient.end()
    }
  })
}
