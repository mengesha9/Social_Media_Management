import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  jsonb,
  boolean,
  pgEnum,
} from "drizzle-orm/pg-core";

// Enums for lifecycle stages and activity types
export const lifecycleStageEnum = pgEnum("lifecycle_stage", [
  "lead",
  "customer",
  "other",
  "future",
  "demo",
  "networking",
  "internal",
  "hiring",
  "quickchat",
  "discover",
  "catchall",
  "churned_customer",
  "paused_customer",
  "lost_contact",
]);

export const activityTypeEnum = pgEnum("activity_type", [
  "note",
  "call",
  "email",
  "meeting",
  "task",
]);

export const syncStatusEnum = pgEnum("sync_status", [
  "pending",
  "in_progress",
  "completed",
  "failed",
]);

// Companies table
export const crmCompaniesTable = pgTable("crm_companies", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  hubspotId: text("hubspot_id").unique(),
  name: text("name").notNull(),
  domain: text("domain"),
  industry: text("industry"),
  employeeCount: integer("employee_count"),
  description: text("description"),
  website: text("website"),
  phone: text("phone"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  postalCode: text("postal_code"),

  // Metadata
  hubspotCreatedAt: timestamp("hubspot_created_at"),
  hubspotUpdatedAt: timestamp("hubspot_updated_at"),
  lastSyncedAt: timestamp("last_synced_at"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Contacts table
export const crmContactsTable = pgTable("crm_contacts", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  hubspotId: text("hubspot_id").unique(),
  email: text("email").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  phone: text("phone"),
  jobTitle: text("job_title"),
  lifecycleStage: lifecycleStageEnum("lifecycle_stage").default("lead"),
  leadSource: text("lead_source"), // from_where field

  // Company association
  companyId: uuid("company_id").references(() => crmCompaniesTable.id),

  // Additional HubSpot properties
  hubspotScore: integer("hubspot_score"),
  firstConversionDate: timestamp("first_conversion_date"),
  closeDate: timestamp("close_date"),
  dealAmount: integer("deal_amount"), // in cents

  // Social and web properties
  website: text("website"),
  linkedinUrl: text("linkedin_url"),
  twitterUrl: text("twitter_url"),

  // Address information
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  postalCode: text("postal_code"),

  // Custom properties as JSON
  customProperties: jsonb("custom_properties"),

  // Metadata
  hubspotCreatedAt: timestamp("hubspot_created_at"),
  hubspotUpdatedAt: timestamp("hubspot_updated_at"),
  lastSyncedAt: timestamp("last_synced_at"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Activities table for notes, calls, emails, etc.
export const crmActivitiesTable = pgTable("crm_activities", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  hubspotId: text("hubspot_id").unique(),
  contactId: uuid("contact_id")
    .references(() => crmContactsTable.id)
    .notNull(),
  companyId: uuid("company_id").references(() => crmCompaniesTable.id),

  type: activityTypeEnum("type").notNull(),
  subject: text("subject"),
  body: text("body"),
  outcome: text("outcome"),

  // Timestamps
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  dueDate: timestamp("due_date"),

  // Additional properties
  duration: integer("duration_minutes"),
  callDirection: text("call_direction"), // inbound/outbound for calls
  emailDirection: text("email_direction"), // inbound/outbound for emails

  // Associated user/owner
  ownerUserId: text("owner_user_id"),
  ownerEmail: text("owner_email"),

  // Metadata
  hubspotCreatedAt: timestamp("hubspot_created_at"),
  hubspotUpdatedAt: timestamp("hubspot_updated_at"),
  lastSyncedAt: timestamp("last_synced_at"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Sync logs table to track synchronization events
export const crmSyncLogsTable = pgTable("crm_sync_logs", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  syncType: text("sync_type").notNull(), // "full", "incremental", "manual"
  status: syncStatusEnum("status").notNull().default("pending"),

  // Sync statistics
  contactsProcessed: integer("contacts_processed").default(0),
  contactsCreated: integer("contacts_created").default(0),
  contactsUpdated: integer("contacts_updated").default(0),
  contactsSkipped: integer("contacts_skipped").default(0),

  companiesProcessed: integer("companies_processed").default(0),
  companiesCreated: integer("companies_created").default(0),
  companiesUpdated: integer("companies_updated").default(0),
  companiesSkipped: integer("companies_skipped").default(0),

  activitiesProcessed: integer("activities_processed").default(0),
  activitiesCreated: integer("activities_created").default(0),
  activitiesUpdated: integer("activities_updated").default(0),
  activitiesSkipped: integer("activities_skipped").default(0),

  // Error tracking
  errorCount: integer("error_count").default(0),
  errorDetails: jsonb("error_details"),

  // Sync timing
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  duration: integer("duration_seconds"),

  // Incremental sync tracking
  lastHubspotModifiedDate: timestamp("last_hubspot_modified_date"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Contact lifecycle history table to track stage changes over time
export const crmContactLifecycleHistoryTable = pgTable(
  "crm_contact_lifecycle_history",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => crmContactsTable.id, { onDelete: "cascade" }),
    previousStage: lifecycleStageEnum("previous_stage"),
    newStage: lifecycleStageEnum("new_stage").notNull(),
    changedAt: timestamp("changed_at").notNull().defaultNow(),
    syncLogId: uuid("sync_log_id").references(() => crmSyncLogsTable.id),
    source: text("source").default("hubspot_sync"), // 'hubspot_sync', 'manual', 'webhook', etc.
    notes: text("notes"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
  }
);

// Keep the existing notified_tasks table
export const notifiedTasksTable = pgTable("notified_tasks", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  taskId: text("task_id").notNull().unique(),
  notifiedAt: timestamp("notified_at").notNull().defaultNow(),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Meetings table - for tracking meetings from various sources (Cal.com, etc.)
export const meetingsTable = pgTable("meetings", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: text("user_id"), // Allow null for external participants
  meetingId: text("meeting_id").unique().notNull(),
  transcriptId: text("transcript_id"),
  meetingTitle: text("meeting_title"),
  meetingLink: text("meeting_link"),
  transcriptUrl: text("transcript_url"),
  duration: integer("duration"),
  date: timestamp("date").notNull(),
  participantEmails: text("participant_emails").array().notNull().default([]),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
