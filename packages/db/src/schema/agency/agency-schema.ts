import { relations } from "drizzle-orm"
import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable, credentialsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"

export const agencyUserRolesEnum = pgEnum("agency_user_roles_enum", [
  "owner",
  "admin",
  "member",
  "viewer",
])

export const agencyTable = pgTable("agency", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  name: text("name").notNull(),
  joinCode: text("join_code").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const agencyRelations = relations(agencyTable, ({ many, one }) => ({
  users: many(usersTable),
  buckets: many(agencyBucketsTable),
  joinRequests: many(agencyJoinRequestsTable),
  userRoles: many(agencyUserRolesTable),
  credentials: many(credentialsTable),
}))

export const agencyBucketsTable = pgTable("agency_buckets", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agencyId: uuid("agency_id")
    .references(() => agencyTable.id, { onDelete: "cascade" })
    .notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const agencyUserRolesTable = pgTable("agency_user_roles", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  agencyId: uuid("agency_id")
    .references(() => agencyTable.id, { onDelete: "cascade" })
    .notNull(),
  role: agencyUserRolesEnum("role").notNull().default("member"),
})

export const agencyUserRolesTableRelations = relations(agencyUserRolesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [agencyUserRolesTable.userId],
    references: [usersTable.id],
  }),
  agency: one(agencyTable, {
    fields: [agencyUserRolesTable.agencyId],
    references: [agencyTable.id],
  }),
}))

export const agencyJoinRequestsTable = pgTable("agency_join_requests", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  agencyId: uuid("agency_id")
    .references(() => agencyTable.id, { onDelete: "cascade" })
    .notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const bucketToUsersTable = pgTable("bucket_to_users", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  bucketId: uuid("bucket_id")
    .references(() => agencyBucketsTable.id, { onDelete: "cascade" })
    .notNull(),
})

export const bucketToUsersRelations = relations(bucketToUsersTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [bucketToUsersTable.userId],
    references: [usersTable.id],
  }),
  bucket: one(agencyBucketsTable, {
    fields: [bucketToUsersTable.bucketId],
    references: [agencyBucketsTable.id],
  }),
}))

export const agencyJoinRequestsRelations = relations(agencyJoinRequestsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [agencyJoinRequestsTable.userId],
    references: [usersTable.id],
  }),
  agency: one(agencyTable, {
    fields: [agencyJoinRequestsTable.agencyId],
    references: [agencyTable.id],
  }),
}))

export const agencyBucketsRelations = relations(agencyBucketsTable, ({ one, many }) => ({
  agency: one(agencyTable, {
    fields: [agencyBucketsTable.agencyId],
    references: [agencyTable.id],
  }),
  agents: many(agentsTable),
  users: many(bucketToUsersTable),
}))
