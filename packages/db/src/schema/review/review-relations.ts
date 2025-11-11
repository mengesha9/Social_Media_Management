import { relations } from "drizzle-orm"
import { actionsTable } from "../actions/action-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"
import {
  reviewFeedbackTable,
  reviewLinkActionsTable,
  reviewLinksTable,
} from "./review-schema"

export const reviewLinksRelations = relations(reviewLinksTable, ({ many, one }) => ({
  agent: one(agentsTable, {
    fields: [reviewLinksTable.agentId],
    references: [agentsTable.id],
  }),
  createdBy: one(usersTable, {
    fields: [reviewLinksTable.createdByUserId],
    references: [usersTable.id],
  }),
  actions: many(reviewLinkActionsTable),
  feedback: many(reviewFeedbackTable),
}))

export const reviewLinkActionsRelations = relations(reviewLinkActionsTable, ({ one }) => ({
  reviewLink: one(reviewLinksTable, {
    fields: [reviewLinkActionsTable.reviewLinkId],
    references: [reviewLinksTable.id],
  }),
  action: one(actionsTable, {
    fields: [reviewLinkActionsTable.actionId],
    references: [actionsTable.id],
  }),
}))

export const reviewFeedbackRelations = relations(reviewFeedbackTable, ({ one }) => ({
  reviewLink: one(reviewLinksTable, {
    fields: [reviewFeedbackTable.reviewLinkId],
    references: [reviewLinksTable.id],
  }),
  action: one(actionsTable, {
    fields: [reviewFeedbackTable.actionId],
    references: [actionsTable.id],
  }),
}))

