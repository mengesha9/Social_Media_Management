import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const webhookEventsTable = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: text("event_id").notNull().unique(), // Stripe event ID
    eventType: text("event_type").notNull(),
    processedAt: timestamp("processed_at").defaultNow().notNull(),
    status: text("status").notNull().default("processed"), // processed, failed
    error: text("error"),
  },
  (table) => {
    return {
      eventIdIdx: index("webhook_events_event_id_idx").on(table.eventId),
      processedAtIdx: index("webhook_events_processed_at_idx").on(table.processedAt),
    }
  },
)
