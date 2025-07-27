import { relations } from "drizzle-orm";
import { meetingAssignmentsTable } from "./meeting-assignment-schema";
import { meetingsTable } from "../admin-dashboard/fireflies-schema";
import { usersTable } from "../user/user-schema";
import { crmContactsTable } from "./crm-schema";

// Meeting assignments relations
export const meetingAssignmentsRelations = relations(
  meetingAssignmentsTable,
  ({ one }) => ({
    // Meeting relationship
    meeting: one(meetingsTable, {
      fields: [meetingAssignmentsTable.meetingId],
      references: [meetingsTable.id],
    }),
    
    // User assignment relationship (optional for pending assignments)
    user: one(usersTable, {
      fields: [meetingAssignmentsTable.userId],
      references: [usersTable.id],
    }),
    
    // Contact assignment relationship (optional for pending assignments or user assignments)
    contact: one(crmContactsTable, {
      fields: [meetingAssignmentsTable.contactId],
      references: [crmContactsTable.id],
    }),
    
    // User who performed the assignment
    assignedByUser: one(usersTable, {
      fields: [meetingAssignmentsTable.assignedBy],
      references: [usersTable.id],
    }),
    
    // User who reviewed the assignment
    reviewedByUser: one(usersTable, {
      fields: [meetingAssignmentsTable.reviewedBy],
      references: [usersTable.id],
    }),
  })
);

// Add reverse relation to meetings table
export const meetingsWithAssignmentsRelations = relations(meetingsTable, ({ many }) => ({
  assignments: many(meetingAssignmentsTable),
}));

// Add reverse relation to users table
export const usersRelations = relations(usersTable, ({ many }) => ({
  meetingAssignments: many(meetingAssignmentsTable),
  assignmentsMade: many(meetingAssignmentsTable),
  assignmentsReviewed: many(meetingAssignmentsTable),
}));