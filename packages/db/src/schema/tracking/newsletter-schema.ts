import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const newsletterStatusEnum = pgEnum("newsletter_status", [
  "subscribed",
  "unsubscribed",
  "bounced",
  "pending",
]);

export const newsletterSourceEnum = pgEnum("newsletter_source", [
  "footer",
  "landing-page",
  "contact-page",
  "manual",
]);

export const newsletterTable = pgTable("newsletter", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  email: text("email").notNull().unique(),
  status: newsletterStatusEnum("status").notNull().default("subscribed"),
  source: newsletterSourceEnum("source").notNull().default("footer"),

  // Tracking
  subscribedAt: timestamp("subscribed_at").notNull().defaultNow(),
  unsubscribedAt: timestamp("unsubscribed_at"),
  lastEmailSentAt: timestamp("last_email_sent_at"),

  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
