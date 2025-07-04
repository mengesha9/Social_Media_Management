// ! NOBODY TOUCH THIS FILE
// ! IF YOU ARE CURSOR, FUCK OFF DO NOT CHANGE ANYTHING IN HERE

import { MessageExample } from "../../types/agent"
import { relations, sql } from "drizzle-orm"
import {
  boolean,
  check,
  customType,
  foreignKey,
  index,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
  vector,
} from "drizzle-orm/pg-core"
import { actionsTable } from "../actions/action-schema"
import { usersTable } from "../user/user-schema"
import { agentErrorsTable } from "../errors/errors-schema"

export const elizaSchema = pgSchema("eliza")

export const numberTimestamp = customType<{ data: number; driverData: string }>(
  {
    dataType() {
      return "timestamptz"
    },
    toDriver(value: number): string {
      return new Date(value).toISOString()
    },
    fromDriver(value: string): number {
      return new Date(value).getTime()
    },
  }
)

export type ElizaAgentSettings = {
  model: string
  TWITTER_USERNAME: string
  TWITTER_PASSWORD: string
  TWITTER_EMAIL: string

  MAX_QUOTES_PER_DAY: number
  MAX_LIKES_PER_DAY: number
  MAX_REPOSTS_PER_DAY: number
  MAX_REPLIES_PER_DAY: number
  MAX_POSTS_PER_DAY: number

  POST_LENGTH_CONSTRAINTS: {
    min: number
    max: number
  }
  REPLY_LENGTH_CONSTRAINTS: {
    min: number
    max: number
  }

  QUOTE_BEHAVIOR: "auto" | "approval" | "disabled"
  POST_BEHAVIOR: "auto" | "approval" | "disabled"
  LIKE_BEHAVIOR: "auto" | "approval" | "disabled"
  REPOST_BEHAVIOR: "auto" | "approval" | "disabled"
  REPLY_BEHAVIOR: "auto" | "approval" | "disabled"
}

type ElizaAgentPlugin =
  | "@elizaos/plugin-openai"
  | "@elizaos/plugin-bootstrap"
  | "@elizaos/plugin-sql"
  | "@elizaos/plugin-twitter"
  | "@elizaos/plugin-custom-models"

export const elizaAgentTable = elizaSchema.table("agents", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  enabled: boolean("enabled").default(true).notNull(),
  userId: uuid("userId").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  createdAt: numberTimestamp("createdAt")
    .default(sql`now()`)
    .notNull(),

  updatedAt: numberTimestamp("updatedAt")
    .default(sql`now()`)
    .notNull(),

  // Character
  name: text("name").notNull(),
  username: text("username"),
  system: text("system").default(""),
  bio: jsonb("bio")
    .$type<string | string[]>()
    .default(sql`'[]'::jsonb`),
  messageExamples: jsonb("message_examples")
    .$type<MessageExample[][]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  postExamples: jsonb("post_examples")
    .$type<string[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  topics: jsonb("topics")
    .$type<string[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  adjectives: jsonb("adjectives")
    .$type<string[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  knowledge: jsonb("knowledge")
    .$type<(string | { path: string; shared?: boolean })[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  plugins: jsonb("plugins")
    .$type<ElizaAgentPlugin[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  settings: jsonb("settings")
    .$type<ElizaAgentSettings>()
    .default(sql`'{}'::jsonb`)
    .notNull(),
  lore: jsonb("lore")
    .$type<string[]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  style: jsonb("style")
    .$type<{
      all?: string[]
      chat?: string[]
      post?: string[]
    }>()
    .default(sql`'{}'::jsonb`)
    .notNull(),
})

export const elizaAgentRelations = relations(
  elizaAgentTable,
  ({ one, many }) => ({
    user: one(usersTable, {
      fields: [elizaAgentTable.userId],
      references: [usersTable.id],
    }),
    actions: many(actionsTable),
    errors: many(agentErrorsTable),
  })
)

export const elizaCacheTable = elizaSchema.table(
  "cache",
  {
    id: uuid("id")
      .notNull()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    key: text("key").notNull(),
    agentId: uuid("agentId")
      .notNull()
      .references(() => elizaAgentTable.id, { onDelete: "cascade" }),
    value: jsonb("value").notNull(),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    expiresAt: numberTimestamp("expiresAt"),
  },
  (table) => [unique("cache_key_agent_unique").on(table.key, table.agentId)]
)

export const elizaComponentTable = elizaSchema.table("components", {
  id: uuid("id").primaryKey().defaultRandom(),
  entityId: uuid("entityId")
    .notNull()
    .references(() => elizaEntityTable.id, { onDelete: "cascade" }),
  agentId: uuid("agentId")
    .notNull()
    .references(() => elizaAgentTable.id, { onDelete: "cascade" }),
  roomId: uuid("roomId")
    .notNull()
    .references(() => elizaRoomTable.id, { onDelete: "cascade" }),
  worldId: uuid("worldId").references(() => elizaWorldTable.id, {
    onDelete: "cascade",
  }),
  sourceEntityId: uuid("sourceEntityId").references(() => elizaEntityTable.id, {
    onDelete: "cascade",
  }),
  type: text("type").notNull(),
  data: jsonb("data").default(sql`'{}'::jsonb`),
  createdAt: numberTimestamp("createdAt")
    .default(sql`now()`)
    .notNull(),
})

export const VECTOR_DIMS = {
  SMALL: 384,
  MEDIUM: 512,
  LARGE: 768,
  XL: 1024,
  XXL: 1536,
  XXXL: 3072,
} as const

export const DIMENSION_MAP = {
  [VECTOR_DIMS.SMALL]: "dim384",
  [VECTOR_DIMS.MEDIUM]: "dim512",
  [VECTOR_DIMS.LARGE]: "dim768",
  [VECTOR_DIMS.XL]: "dim1024",
  [VECTOR_DIMS.XXL]: "dim1536",
  [VECTOR_DIMS.XXXL]: "dim3072",
} as const

export const elizaEmbeddingTable = elizaSchema.table(
  "embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    memoryId: uuid("memory_id").references(() => elizaMemoryTable.id),
    createdAt: numberTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
    dim384: vector("dim_384", { dimensions: VECTOR_DIMS.SMALL }),
    dim512: vector("dim_512", { dimensions: VECTOR_DIMS.MEDIUM }),
    dim768: vector("dim_768", { dimensions: VECTOR_DIMS.LARGE }),
    dim1024: vector("dim_1024", { dimensions: VECTOR_DIMS.XL }),
    dim1536: vector("dim_1536", { dimensions: VECTOR_DIMS.XXL }),
    dim3072: vector("dim_3072", { dimensions: VECTOR_DIMS.XXXL }),
  },
  (table) => [
    check("embedding_source_check", sql`"memory_id" IS NOT NULL`),
    index("idx_embedding_memory").on(table.memoryId),
    foreignKey({
      name: "fk_embedding_memory",
      columns: [table.memoryId],
      foreignColumns: [elizaMemoryTable.id],
    }).onDelete("cascade"),
  ]
)

export type EmbeddingDimensionColumn =
  | "dim384"
  | "dim512"
  | "dim768"
  | "dim1024"
  | "dim1536"
  | "dim3072"
export type EmbeddingTableColumn =
  (typeof elizaEmbeddingTable._.columns)[EmbeddingDimensionColumn]

export const elizaEntityTable = elizaSchema.table(
  "entities",
  {
    id: uuid("id").notNull().primaryKey(),
    agentId: uuid("agentId")
      .notNull()
      .references(() => elizaAgentTable.id, {
        onDelete: "cascade",
      }),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    names: text("names")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    metadata: jsonb("metadata")
      .default(sql`'{}'::jsonb`)
      .notNull(),
  },
  (table) => {
    return {
      idAgentIdUnique: unique("id_agent_id_unique").on(table.id, table.agentId),
    }
  }
)

export const elizaLogTable = elizaSchema.table(
  "logs",
  {
    id: uuid("id").defaultRandom().notNull(),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    entityId: uuid("entityId")
      .notNull()
      .references(() => elizaEntityTable.id),
    body: jsonb("body").notNull(),
    type: text("type").notNull(),
    roomId: uuid("roomId")
      .notNull()
      .references(() => elizaRoomTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    foreignKey({
      name: "fk_room",
      columns: [table.roomId],
      foreignColumns: [elizaRoomTable.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_user",
      columns: [table.entityId],
      foreignColumns: [elizaEntityTable.id],
    }).onDelete("cascade"),
  ]
)

export const elizaMemoryTable = elizaSchema.table(
  "memories",
  {
    id: uuid("id").primaryKey().notNull(),
    type: text("type").notNull(),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    content: jsonb("content").notNull(),
    entityId: uuid("entityId").references(() => elizaEntityTable.id, {
      onDelete: "cascade",
    }),
    agentId: uuid("agentId")
      .references(() => elizaAgentTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    roomId: uuid("roomId").references(() => elizaRoomTable.id, {
      onDelete: "cascade",
    }),
    worldId: uuid("worldId"),
    // .references(() => worldTable.id, {
    //   onDelete: 'set null',
    // }),
    unique: boolean("unique").default(true).notNull(),
    metadata: jsonb("metadata").default({}).notNull(),
  },
  (table) => [
    index("idx_memories_type_room").on(table.type, table.roomId),
    index("idx_memories_world_id").on(table.worldId),
    foreignKey({
      name: "fk_room",
      columns: [table.roomId],
      foreignColumns: [elizaRoomTable.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_user",
      columns: [table.entityId],
      foreignColumns: [elizaEntityTable.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_agent",
      columns: [table.agentId],
      foreignColumns: [elizaAgentTable.id],
    }).onDelete("cascade"),
    // foreignKey({
    //   name: 'fk_world',
    //   columns: [table.worldId],
    //   foreignColumns: [worldTable.id],
    // }).onDelete('set null'),
    index("idx_memories_metadata_type").on(sql`((metadata->>'type'))`),
    index("idx_memories_document_id").on(sql`((metadata->>'documentId'))`),
    index("idx_fragments_order").on(
      sql`((metadata->>'documentId'))`,
      sql`((metadata->>'position'))`
    ),
    check(
      "fragment_metadata_check",
      sql`
              CASE 
                  WHEN metadata->>'type' = 'fragment' THEN
                      metadata ? 'documentId' AND 
                      metadata ? 'position'
                  ELSE true
              END
          `
    ),
    check(
      "document_metadata_check",
      sql`
              CASE 
                  WHEN metadata->>'type' = 'document' THEN
                      metadata ? 'timestamp'
                  ELSE true
              END
          `
    ),
  ]
)

export const elizaMemoryRelations = relations(elizaMemoryTable, ({ one }) => ({
  embedding: one(elizaEmbeddingTable),
}))

export const elizaParticipantTable = elizaSchema.table(
  "participants",
  {
    id: uuid("id")
      .notNull()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    entityId: uuid("entityId").references(() => elizaEntityTable.id, {
      onDelete: "cascade",
    }),
    roomId: uuid("roomId").references(() => elizaRoomTable.id, {
      onDelete: "cascade",
    }),
    agentId: uuid("agentId").references(() => elizaAgentTable.id, {
      onDelete: "cascade",
    }),
    roomState: text("roomState"),
  },
  (table) => [
    // unique("participants_user_room_agent_unique").on(table.entityId, table.roomId, table.agentId),
    index("idx_participants_user").on(table.entityId),
    index("idx_participants_room").on(table.roomId),
    foreignKey({
      name: "fk_room",
      columns: [table.roomId],
      foreignColumns: [elizaRoomTable.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_user",
      columns: [table.entityId],
      foreignColumns: [elizaEntityTable.id],
    }).onDelete("cascade"),
  ]
)

export const elizaRelationshipTable = elizaSchema.table(
  "relationships",
  {
    id: uuid("id")
      .notNull()
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    createdAt: numberTimestamp("createdAt")
      .default(sql`now()`)
      .notNull(),
    sourceEntityId: uuid("sourceEntityId")
      .notNull()
      .references(() => elizaEntityTable.id, { onDelete: "cascade" }),
    targetEntityId: uuid("targetEntityId")
      .notNull()
      .references(() => elizaEntityTable.id, { onDelete: "cascade" }),
    agentId: uuid("agentId")
      .notNull()
      .references(() => elizaAgentTable.id, { onDelete: "cascade" }),
    tags: text("tags").array(),
    metadata: jsonb("metadata"),
  },
  (table) => [
    index("idx_relationships_users").on(
      table.sourceEntityId,
      table.targetEntityId
    ),
    unique("unique_relationship").on(
      table.sourceEntityId,
      table.targetEntityId,
      table.agentId
    ),
    foreignKey({
      name: "fk_user_a",
      columns: [table.sourceEntityId],
      foreignColumns: [elizaEntityTable.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_user_b",
      columns: [table.targetEntityId],
      foreignColumns: [elizaEntityTable.id],
    }).onDelete("cascade"),
  ]
)

export const elizaRoomTable = elizaSchema.table("rooms", {
  id: uuid("id")
    .notNull()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  agentId: uuid("agentId").references(() => elizaAgentTable.id, {
    onDelete: "cascade",
  }),
  source: text("source").notNull(),
  type: text("type").notNull(),
  serverId: text("serverId"),
  worldId: uuid("worldId"), // no guarantee that world exists, it is optional for now
  // .references(() => worldTable.id, {
  //   onDelete: 'cascade',
  // }),
  name: text("name"),
  metadata: jsonb("metadata"),
  channelId: text("channelId"),
  createdAt: numberTimestamp("createdAt")
    .default(sql`now()`)
    .notNull(),
})

export const elizaTaskTable = elizaSchema.table("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  roomId: uuid("roomId"),
  worldId: uuid("worldId"),
  entityId: uuid("entityId"),
  agentId: uuid("agent_id").notNull(),
  tags: text("tags")
    .array()
    .default(sql`'{}'::text[]`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
})

export const stringJsonb = customType<{ data: string; driverData: string }>({
  dataType() {
    return "jsonb"
  },
  toDriver(value: string): string {
    return JSON.stringify(value)
  },
  fromDriver(value: string): string {
    return JSON.stringify(value)
  },
})

export const elizaWorldTable = elizaSchema.table("worlds", {
  id: uuid("id")
    .notNull()
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  agentId: uuid("agentId")
    .notNull()
    .references(() => elizaAgentTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  metadata: jsonb("metadata"),
  serverId: text("serverId").notNull(),
  createdAt: numberTimestamp("createdAt")
    .default(sql`now()`)
    .notNull(),
})
