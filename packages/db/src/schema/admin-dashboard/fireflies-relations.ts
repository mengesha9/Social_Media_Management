import { relations } from "drizzle-orm";
import {
  firefliesUsersTable,
  userConversationsDailyTable,
  meetingsTable,
} from "./fireflies-schema";

// Fireflies Users Relations
export const firefliesUsersRelations = relations(
  firefliesUsersTable,
  ({ many }) => ({
    userConversationsDaily: many(userConversationsDailyTable),
    meetings: many(meetingsTable),
  })
);

// User Conversations Daily Relations
export const userConversationsDailyRelations = relations(
  userConversationsDailyTable,
  ({ one }) => ({
    firefliesUser: one(firefliesUsersTable, {
      fields: [userConversationsDailyTable.userId],
      references: [firefliesUsersTable.userId],
    }),
  })
);

// Meetings Relations
export const meetingsRelations = relations(meetingsTable, ({ one }) => ({
  firefliesUser: one(firefliesUsersTable, {
    fields: [meetingsTable.userId],
    references: [firefliesUsersTable.userId],
  }),
}));
