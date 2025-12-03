import { relations } from "drizzle-orm"
import { boolean, jsonb, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export const errorSeverityEnum = pgEnum("error_severity", ["error", "warning", "info"])

export const agentErrorsTable = pgTable("agent_errors", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  severity: errorSeverityEnum("severity").notNull().default("error"),
  data: jsonb("data").$type<AgentError>().notNull(),
  hasSeen: boolean("has_seen").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const agentErrorsRelations = relations(agentErrorsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentErrorsTable.agentId],
    references: [agentsTable.id],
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
  platform: string
}

export type AgentStartError = {
  type: "failed_start"
  platform: string
}

export type AgentCrashError = {
  type: "crash"
}

export type AgentPasskeyError = {
  type: "passkey"
}

export type AgentRestartWarning = {
  type: "restart"
}

export type AgentTwitterBlockedError = {
  type: "blocked"
  platform: string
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
  | AgentTwitterBlockedError
  | AgentStartError
  | AgentPasskeyError
