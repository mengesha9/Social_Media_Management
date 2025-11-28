import { pgTable, uuid, text, timestamp, boolean, integer, jsonb } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"
import { actionsTable } from "../actions/action-schema"
import { agentSchema } from "../sigma/sigma-schema"

// Stores incoming replies to agent posts/replies
export const incomingRepliesTable = agentSchema.table("incoming_replies", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  platform: text("platform").notNull(), // "twitter", "linkedin", "reddit"

  // Reply metadata
  platformReplyId: text("platform_reply_id").notNull().unique(),
  authorUsername: text("author_username").notNull(),
  authorId: text("author_id").notNull(),
  replyContent: text("reply_content").notNull(),

  // What is being replied to
  parentPlatformId: text("parent_platform_id").notNull(), // Post/reply ID this is responding to
  parentActionId: uuid("parent_action_id").references(() => actionsTable.id),
  conversationDepth: integer("conversation_depth").notNull().default(1), // 1 = direct reply, 2+ = nested

  // Status tracking
  processed: boolean("processed").notNull().default(false),
  responseGenerated: boolean("response_generated").notNull().default(false),
  responseActionId: uuid("response_action_id").references(() => actionsTable.id),

  // Safety & filtering
  flaggedAsSpam: boolean("flagged_as_spam").notNull().default(false),
  flaggedAsInappropriate: boolean("flagged_as_inappropriate").notNull().default(false),
  moderationScore: jsonb("moderation_score").$type<{
    spam: number
    toxicity: number
    safe: boolean
  }>(),

  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
})

// Tracks user engagement patterns and preferences
export const userEngagementPreferencesTable = agentSchema.table("user_engagement_preferences", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  platformUserId: text("platform_user_id").notNull(),
  platformUsername: text("platform_username").notNull(),

  // Interaction history
  totalInteractions: integer("total_interactions").notNull().default(1),
  lastInteractionAt: timestamp("last_interaction_at").notNull(),
  firstInteractionAt: timestamp("first_interaction_at").notNull(),

  // Preference signals
  positiveEngagements: integer("positive_engagements").notNull().default(0), // likes, retweets of agent replies
  negativeEngagements: integer("negative_engagements").notNull().default(0), // blocks, mutes detected

  // Auto-response settings per user
  autoResponseEnabled: boolean("auto_response_enabled").notNull().default(true),
  maxRepliesPerDay: integer("max_replies_per_day").notNull().default(3),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})
