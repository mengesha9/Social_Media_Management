import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"
import { actionsTable } from "../actions/action-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"
import { reviewFeedbackTypeEnum, reviewLinkStatusEnum } from "../shared/enums-schema"

export type ReviewMetadata = Record<string, unknown>

export const reviewLinksTable = pgTable(
  "review_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    createdByUserId: uuid("created_by_user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    token: text("token").notNull(),
    status: reviewLinkStatusEnum("status").notNull().default("active"),
    expiresAt: timestamp("expires_at"),
    recipientEmail: text("recipient_email"),
    recipientPhone: text("recipient_phone"),
    metadata: jsonb("metadata").$type<ReviewMetadata>().default({}).notNull(),
    notes: text("notes"),
    viewCount: integer("view_count").notNull().default(0),
    firstViewedAt: timestamp("first_viewed_at"),
    lastViewedAt: timestamp("last_viewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("review_links_token_unique").on(table.token),
    index("review_links_agent_idx").on(table.agentId),
    index("review_links_status_idx").on(table.status),
  ],
)

export const reviewLinkActionsTable = pgTable(
  "review_link_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reviewLinkId: uuid("review_link_id")
      .references(() => reviewLinksTable.id, { onDelete: "cascade" })
      .notNull(),
    actionId: uuid("action_id")
      .references(() => actionsTable.id, { onDelete: "cascade" })
      .notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("review_link_actions_unique").on(table.reviewLinkId, table.actionId),
    index("review_link_actions_action_idx").on(table.actionId),
  ],
)

export const reviewFeedbackTable = pgTable(
  "review_feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reviewLinkId: uuid("review_link_id")
      .references(() => reviewLinksTable.id, { onDelete: "cascade" })
      .notNull(),
    actionId: uuid("action_id").references(() => actionsTable.id, { onDelete: "set null" }),
    feedbackType: reviewFeedbackTypeEnum("feedback_type").notNull().default("comment"),
    comment: text("comment"),
    authorName: text("author_name"),
    authorEmail: text("author_email"),
    authorPhone: text("author_phone"),
    metadata: jsonb("metadata").$type<ReviewMetadata>(),
    isResolved: boolean("is_resolved").notNull().default(false),
    submittedAt: timestamp("submitted_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("review_feedback_review_link_idx").on(table.reviewLinkId),
    index("review_feedback_action_idx").on(table.actionId),
    index("review_feedback_type_idx").on(table.feedbackType),
  ],
)

