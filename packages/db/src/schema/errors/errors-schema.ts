import {
  boolean,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { elizaAgentTable } from "../eliza/eliza-schema"
import { relations } from "drizzle-orm"
import { usersTable } from "../user/user-schema"

export const errorSeverityEnum = pgEnum("error_severity", [
  "error",
  "warning",
  "info",
])

export const agentErrorsTable = pgTable("agent_errors", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  severity: errorSeverityEnum("severity").notNull().default("error"),
  data: jsonb("data").$type<AgentError>().notNull(),
  hasSeen: boolean("has_seen").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const agentErrorsRelations = relations(agentErrorsTable, ({ one }) => ({
  agent: one(elizaAgentTable, {
    fields: [agentErrorsTable.agentId],
    references: [elizaAgentTable.id],
  }),
  user: one(usersTable, {
    fields: [agentErrorsTable.userId],
    references: [usersTable.id],
  }),
}))

export type AgentPostError = {
  type: "post"
  scheduledFor: Date | null
  content: string
  canRetry: boolean
}

export type AgentQuoteError = {
  type: "quote"
  scheduledFor: Date | null
  originalContent: string
  quoteContent: string
  canRetry: boolean
}

export type AgentReplyError = {
  type: "reply"
  scheduledFor: Date | null
  originalContent: string
  replyContent: string
  canRetry: boolean
}

export type AgentLikeError = {
  type: "like"
  scheduledFor: Date | null
  originalContent: string
  canRetry: boolean
}

export type AgentRepostError = {
  type: "repost"
  scheduledFor: Date | null
  originalContent: string
  canRetry: boolean
}

export type AgentLoginError = {
  type: "login"
  platform: "twitter"
}

export type AgentCrashError = {
  type: "crash"
  platform: "twitter"
}

export type AgentRestartWarning = {
  type: "restart"
  platform: "twitter"
}

export type AgentError =
  | AgentPostError
  | AgentQuoteError
  | AgentReplyError
  | AgentLikeError
  | AgentRepostError
  | AgentLoginError
  | AgentCrashError
  | AgentRestartWarning
