import { pgTable, uuid, text, real, jsonb, timestamp, index } from "drizzle-orm/pg-core"
import { actionsTable } from "./action-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { agentClientEnum } from "../shared/enums-schema"

export type ActionClassificationMetadata = Record<string, unknown>

export const actionClassificationsTable = pgTable(
  "action_classifications",
  {
    actionId: uuid("action_id")
      .primaryKey()
      .references(() => actionsTable.id, { onDelete: "cascade" })
      .notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    client: agentClientEnum("client").notNull(),
    postType: text("post_type").notNull(),
    intent: text("intent").notNull(),
    contentTheme: text("content_theme").notNull(),
    confidence: real("confidence").notNull().default(0.5),
    classifierVersion: text("classifier_version").notNull(),
    source: text("source").notNull().default("heuristic"),
    metadata: jsonb("metadata").$type<ActionClassificationMetadata>().default({}).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    agentIntentIdx: index("action_classifications_agent_intent_idx").on(
      table.agentId,
      table.intent,
    ),
    agentThemeIdx: index("action_classifications_agent_theme_idx").on(
      table.agentId,
      table.contentTheme,
    ),
    clientPostTypeIdx: index("action_classifications_client_post_type_idx").on(
      table.client,
      table.postType,
    ),
  }),
)

export type ActionClassification = typeof actionClassificationsTable.$inferSelect

