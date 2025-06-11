import {
  boolean,
  integer,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const authSchema = pgSchema("auth");
export const authUsers = authSchema.table("users", {
  id: uuid("id").primaryKey(),
});

export const userPlans = pgEnum("user_plans", ["free", "monthly"]);

export const publicUsers = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" })
    .notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  emailVerified: boolean("email_verified").notNull().default(false),
  plan: userPlans("plan").notNull().default("free"),
  timezone: text("timezone").notNull().default("America/New_York"),
  agentLimit: integer("agent_limit").notNull().default(1),
});


import { sql } from "drizzle-orm";


import {
  elizaAgentTable,
  elizaCacheTable,
  elizaComponentTable,
  elizaEmbeddingTable,
  elizaEntityTable,
  elizaLogTable,
  elizaMemoryTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaTaskTable,
  elizaWorldTable,
} from "@squib/db";


export { elizaAgentTable as agentTable };
export { elizaCacheTable as cacheTable };
export { elizaComponentTable as componentTable };
export { elizaEmbeddingTable as embeddingTable };
export { elizaEntityTable as entityTable };
export { elizaLogTable as logTable };
export { elizaMemoryTable as memoryTable };
export { elizaParticipantTable as participantTable };
export { elizaRelationshipTable as relationshipTable };
export { elizaRoomTable as roomTable };
export { elizaWorldTable as worldTable };
export { elizaTaskTable as taskTable };