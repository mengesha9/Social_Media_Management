import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
} from "drizzle-orm/pg-core";
import { crmContactsTable } from "./crm-schema";

// Enum for booking status
export const bookingStatusEnum = pgEnum("booking_status", [
  "created",
  "confirmed",
  "canceled",
  "rejected",
  "rescheduled",
  "completed",
]);

// Cal.com bookings table
export const calBookingsTable = pgTable("cal_bookings", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  // Cal.com booking information
  calBookingId: text("cal_booking_id").unique().notNull(),
  calEventTypeId: text("cal_event_type_id"),
  calUserId: text("cal_user_id"),

  // Contact association
  contactId: uuid("contact_id").references(() => crmContactsTable.id),
  contactEmail: text("contact_email").notNull(),
  hubspotContactId: text("hubspot_contact_id"), // HubSpot contact ID for direct reference

  // Booking details
  title: text("title").notNull(),
  description: text("description"),
  status: bookingStatusEnum("status").notNull().default("created"),

  // Timing
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  duration: text("duration"), // in minutes
  timeZone: text("time_zone"),

  // Attendee information
  attendeeName: text("attendee_name"),
  attendeeEmail: text("attendee_email").notNull(),
  attendeePhone: text("attendee_phone"),
  attendeeTimeZone: text("attendee_time_zone"),

  // Meeting details
  location: text("location"),
  meetingUrl: text("meeting_url"),

  // Additional Cal.com data
  calMetadata: jsonb("cal_metadata"), // Store raw webhook data

  // Tracking
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  canceledAt: timestamp("canceled_at"),
  rescheduledAt: timestamp("rescheduled_at"),
  completedAt: timestamp("completed_at"),
});

// Cal.com webhook logs for debugging
export const calWebhookLogsTable = pgTable("cal_webhook_logs", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  webhookId: text("webhook_id"),
  eventType: text("event_type").notNull(),
  bookingId: text("booking_id"),

  payload: jsonb("payload").notNull(),
  processedSuccessfully: text("processed_successfully").default("pending"),
  errorMessage: text("error_message"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
});
