import { relations } from "drizzle-orm"
import { boolean, index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"

// Track posts made by pro users that are eligible for community engagement
export const communityPostsTable = pgTable(
  "community_posts",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    userId: uuid("user_id")
      .references(() => usersTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    platform: text("platform").notNull(), // "twitter" or "linkedin"
    platformPostId: text("platform_post_id").notNull(), // The actual post ID on the platform
    postContent: text("post_content"), // Store the content for context
    postCreatedAt: timestamp("post_created_at").notNull(), // When the post was created on the platform
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("community_posts_agent_id_idx").on(table.agentId),
    index("community_posts_user_id_idx").on(table.userId),
    index("community_posts_platform_idx").on(table.platform),
    index("community_posts_created_at_idx").on(table.createdAt),
    unique("community_posts_unique").on(table.platform, table.platformPostId),
  ],
)

// Track which agents have engaged with which posts
export const communityEngagementsTable = pgTable(
  "community_engagements",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    postId: uuid("post_id")
      .references(() => communityPostsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    engagingAgentId: uuid("engaging_agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    engagementType: text("engagement_type").notNull().default("like"), // "like", "reply", "repost", etc.
    scheduled: boolean("scheduled").notNull().default(false), // Whether this engagement is scheduled
    scheduledFor: timestamp("scheduled_for"), // When to perform the engagement
    completed: boolean("completed").notNull().default(false),
    completedAt: timestamp("completed_at"),
    error: text("error"), // Any error that occurred during engagement
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("community_engagements_post_id_idx").on(table.postId),
    index("community_engagements_agent_id_idx").on(table.engagingAgentId),
    index("community_engagements_scheduled_idx").on(table.scheduled, table.scheduledFor),
    index("community_engagements_completed_idx").on(table.completed),
    unique("community_engagements_unique").on(
      table.postId,
      table.engagingAgentId,
      table.engagementType,
    ),
  ],
)

// Relations
export const communityPostsRelations = relations(communityPostsTable, ({ one, many }) => ({
  agent: one(agentsTable, {
    fields: [communityPostsTable.agentId],
    references: [agentsTable.id],
  }),
  user: one(usersTable, {
    fields: [communityPostsTable.userId],
    references: [usersTable.id],
  }),
  engagements: many(communityEngagementsTable),
}))

export const communityEngagementsRelations = relations(communityEngagementsTable, ({ one }) => ({
  post: one(communityPostsTable, {
    fields: [communityEngagementsTable.postId],
    references: [communityPostsTable.id],
  }),
  engagingAgent: one(agentsTable, {
    fields: [communityEngagementsTable.engagingAgentId],
    references: [agentsTable.id],
  }),
}))
