import { relations } from "drizzle-orm"
import { boolean, index, jsonb, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { actionsTable } from "../actions/action-schema"
import { agentSchema, agentsTable } from "../sigma/sigma-schema"

export const agentSmsSettingsTable = agentSchema.table(
  "agent_sms_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agentsTable.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    phoneNumbers: text("phone_numbers").array().notNull().default([]),

    notifyPost: boolean("notify_post").default(true),
    notifyReply: boolean("notify_reply").default(true),
    notifyQuote: boolean("notify_quote").default(true),
    notifyRepost: boolean("notify_repost").default(false),
    notifyLike: boolean("notify_like").default(false),
    notifyDm: boolean("notify_dm").default(true),

    notifyLinkedinPost: boolean("notify_linkedin_post").default(true),
    notifyLinkedinReply: boolean("notify_linkedin_reply").default(true),
    notifyLinkedinLike: boolean("notify_linkedin_like").default(false),
    notifyLinkedinRepost: boolean("notify_linkedin_repost").default(false),

    notifyRedditPost: boolean("notify_reddit_post").default(true),
    notifyRedditComment: boolean("notify_reddit_comment").default(true),
    notifyRedditUpvote: boolean("notify_reddit_upvote").default(false),
    notifyRedditDownvote: boolean("notify_reddit_downvote").default(false),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    agentIdIdx: index("idx_agent_sms_settings_agent_id").on(table.agentId),
    enabledIdx: index("idx_agent_sms_settings_enabled").on(table.enabled),
  }),
)

export const smsConversationsTable = agentSchema.table(
  "sms_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actionId: uuid("action_id")
      .notNull()
      .references(() => actionsTable.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agentsTable.id, { onDelete: "cascade" }),
    phoneNumber: text("phone_number").notNull(),

    status: text("status").notNull().default("awaiting_response"),
    lastMessageSent: text("last_message_sent"),
    lastMessageReceived: text("last_message_received"),

    userResponse: text("user_response"),
    rejectionReason: text("rejection_reason"),
    awaitingRejectionReason: boolean("awaiting_rejection_reason").default(false),

    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    actionIdIdx: index("idx_sms_conversations_action_id").on(table.actionId),
    statusIdx: index("idx_sms_conversations_status").on(table.status),
    expiresAtIdx: index("idx_sms_conversations_expires_at").on(table.expiresAt),
    phoneNumberIdx: index("idx_sms_conversations_phone_number").on(table.phoneNumber),
  }),
)

export const smsLogsTable = agentSchema.table(
  "sms_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    twilioMessageSid: text("twilio_message_sid").unique(),
    direction: text("direction").notNull(),

    fromNumber: text("from_number").notNull(),
    toNumber: text("to_number").notNull(),
    messageBody: text("message_body").notNull(),

    status: text("status").notNull(),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),

    actionId: uuid("action_id").references(() => actionsTable.id, { onDelete: "set null" }),
    agentId: uuid("agent_id").references(() => agentsTable.id, { onDelete: "set null" }),
    conversationId: uuid("conversation_id").references(() => smsConversationsTable.id, {
      onDelete: "set null",
    }),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),

    metadata: jsonb("metadata").default({}),
  },
  (table) => ({
    twilioSidIdx: index("idx_sms_logs_twilio_sid").on(table.twilioMessageSid),
    actionIdIdx: index("idx_sms_logs_action_id").on(table.actionId),
    directionIdx: index("idx_sms_logs_direction").on(table.direction),
    createdAtIdx: index("idx_sms_logs_created_at").on(table.createdAt),
  }),
)

export const agentSmsSettingsRelations = relations(agentSmsSettingsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentSmsSettingsTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const smsConversationsRelations = relations(smsConversationsTable, ({ one }) => ({
  action: one(actionsTable, {
    fields: [smsConversationsTable.actionId],
    references: [actionsTable.id],
  }),
  agent: one(agentsTable, {
    fields: [smsConversationsTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const smsLogsRelations = relations(smsLogsTable, ({ one }) => ({
  action: one(actionsTable, {
    fields: [smsLogsTable.actionId],
    references: [actionsTable.id],
  }),
  agent: one(agentsTable, {
    fields: [smsLogsTable.agentId],
    references: [agentsTable.id],
  }),
  conversation: one(smsConversationsTable, {
    fields: [smsLogsTable.conversationId],
    references: [smsConversationsTable.id],
  }),
}))

export type AgentSmsSettings = typeof agentSmsSettingsTable.$inferSelect
export type InsertAgentSmsSettings = typeof agentSmsSettingsTable.$inferInsert
export type SmsConversation = typeof smsConversationsTable.$inferSelect
export type InsertSmsConversation = typeof smsConversationsTable.$inferInsert
export type SmsLog = typeof smsLogsTable.$inferSelect
export type InsertSmsLog = typeof smsLogsTable.$inferInsert
