import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  unique,
  index,
} from "drizzle-orm/pg-core";
import { meetingsTable } from "../admin-dashboard/fireflies-schema";
import { usersTable } from "../user/user-schema";
import { crmContactsTable } from "./crm-schema";

// Enums for assignment status and types
export const assignmentStatusEnum = pgEnum("assignment_status", [
  "pending",
  "assigned",
  "dismissed",
]);

export const assignmentTypeEnum = pgEnum("assignment_type", [
  "auto",
  "manual",
]);

// Meeting assignments table - tracks which meetings are assigned to which users
export const meetingAssignmentsTable = pgTable("meeting_assignments", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  
  // Meeting reference
  meetingId: uuid("meeting_id")
    .references(() => meetingsTable.id, { onDelete: "cascade" })
    .notNull(),
  
  // User assignment (null for pending assignments)
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" }),
  
  // Contact assignment (null for pending assignments or user assignments)
  contactId: uuid("contact_id")
    .references(() => crmContactsTable.id, { onDelete: "cascade" }),
  
  // Assignment status
  status: assignmentStatusEnum("status").notNull().default("pending"),
  
  // Type of assignment (null for pending)
  assignmentType: assignmentTypeEnum("assignment_type"),
  
  // For pending assignments - emails that could potentially be assigned
  candidateEmails: text("candidate_emails").array(),
  
  // Assignment tracking
  assignedAt: timestamp("assigned_at"),
  assignedBy: uuid("assigned_by").references(() => usersTable.id),
  
  // Review tracking
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: uuid("reviewed_by").references(() => usersTable.id),
  
  // Notes for manual review/dismissal
  notes: text("notes"),
  
  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  // Unique constraint to prevent duplicate assignments
  meetingUserUnique: unique("meeting_user_unique").on(table.meetingId, table.userId),
  meetingContactUnique: unique("meeting_contact_unique").on(table.meetingId, table.contactId),
  
  // Indexes for performance
  meetingIdIdx: index("meeting_assignments_meeting_id_idx").on(table.meetingId),
  userIdIdx: index("meeting_assignments_user_id_idx").on(table.userId),
  contactIdIdx: index("meeting_assignments_contact_id_idx").on(table.contactId),
  statusIdx: index("meeting_assignments_status_idx").on(table.status),
  createdAtIdx: index("meeting_assignments_created_at_idx").on(table.createdAt),
}));

// Type exports for TypeScript
export type MeetingAssignment = typeof meetingAssignmentsTable.$inferSelect;
export type NewMeetingAssignment = typeof meetingAssignmentsTable.$inferInsert;
export type AssignmentStatus = typeof assignmentStatusEnum.enumValues[number];
export type AssignmentType = typeof assignmentTypeEnum.enumValues[number];