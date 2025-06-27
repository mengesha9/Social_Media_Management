import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const notifiedTasksTable = pgTable("notified_tasks", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  taskId: text("task_id").notNull().unique(),
  notifiedAt: timestamp("notified_at").notNull().defaultNow(),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
