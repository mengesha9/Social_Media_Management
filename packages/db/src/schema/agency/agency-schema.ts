import { relations } from "drizzle-orm"
import { jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"
import { platformEnum } from "../onboarding/onboarding-schema"
import { agentsTable, credentialsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"

export const agencyUserRolesEnum = pgEnum("agency_user_roles_enum", [
  "owner",
  "admin",
  "member",
  "viewer",
])

export const agencyInviteTypeEnum = pgEnum("agency_invite_type", [
  "onboarding_oauth_dashboard",
  "onboarding_oauth",
  "oauth_dashboard",
  "oauth_only",
  "onboarding_only",
])

export const agencyInviteStatusEnum = pgEnum("agency_invite_status", [
  "pending",
  "accepted",
  "expired",
])

export const agencyTable = pgTable("agency", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  name: text("name").notNull(),
  joinCode: text("join_code").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
})

export const agencyRelations = relations(agencyTable, ({ many, one }) => ({
  users: many(usersTable),
  buckets: many(agencyBucketsTable),
  joinRequests: many(agencyJoinRequestsTable),
  userRoles: many(agencyUserRolesTable),
  credentials: many(credentialsTable),
  invites: many(agencyInvitesTable),
  teamMemberInvites: many(agencyTeamMemberInvitesTable),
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

export const agencyInvitesTable = pgTable(
  "agency_invites",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    agencyId: uuid("agency_id")
      .references(() => agencyTable.id, { onDelete: "cascade" })
      .notNull(),
    agencyBucketId: uuid("agency_bucket_id")
      .references(() => agencyBucketsTable.id, { onDelete: "cascade" })
      .notNull(),
    email: text("email").notNull(),
    platform: platformEnum("platform").notNull(),
    inviteType: agencyInviteTypeEnum("invite_type").notNull(),
    token: text("token").notNull().unique(),
    status: agencyInviteStatusEnum("status").notNull().default("pending"),
    agentId: uuid("agent_id").references(() => agentsTable.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at").notNull(),
    createdBy: uuid("created_by")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    acceptedAt: timestamp("accepted_at"),
    acceptedBy: uuid("accepted_by").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("agency_invites_token_idx").on(table.token)],
)

export const agencyInvitesRelations = relations(agencyInvitesTable, ({ one }) => ({
  agency: one(agencyTable, {
    fields: [agencyInvitesTable.agencyId],
    references: [agencyTable.id],
  }),
  agencyBucket: one(agencyBucketsTable, {
    fields: [agencyInvitesTable.agencyBucketId],
    references: [agencyBucketsTable.id],
  }),
  agent: one(agentsTable, {
    fields: [agencyInvitesTable.agentId],
    references: [agentsTable.id],
  }),
  createdByUser: one(usersTable, {
    fields: [agencyInvitesTable.createdBy],
    references: [usersTable.id],
    relationName: "invite_created_by",
  }),
  acceptedByUser: one(usersTable, {
    fields: [agencyInvitesTable.acceptedBy],
    references: [usersTable.id],
    relationName: "invite_accepted_by",
  }),
}))

export const clientAgentAccessTable = pgTable(
  "client_agent_access",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    userId: uuid("user_id")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    accessType: text("access_type").notNull().default("read_only"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("client_agent_access_user_agent_idx").on(table.userId, table.agentId)],
)

export const clientAgentAccessRelations = relations(clientAgentAccessTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [clientAgentAccessTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [clientAgentAccessTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const agencyTeamMemberInvitesTable = pgTable(
  "agency_team_member_invites",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    agencyId: uuid("agency_id")
      .references(() => agencyTable.id, { onDelete: "cascade" })
      .notNull(),
    email: text("email").notNull(),
    role: agencyUserRolesEnum("role").notNull(),
    token: text("token").notNull().unique(),
    status: agencyInviteStatusEnum("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at").notNull(),
    createdBy: uuid("created_by")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    acceptedAt: timestamp("accepted_at"),
    acceptedBy: uuid("accepted_by").references(() => usersTable.id, { onDelete: "set null" }),
    bucketIds: jsonb("bucket_ids").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [uniqueIndex("agency_team_member_invites_token_idx").on(table.token)],
)

export const agencyTeamMemberInvitesRelations = relations(
  agencyTeamMemberInvitesTable,
  ({ one }) => ({
    agency: one(agencyTable, {
      fields: [agencyTeamMemberInvitesTable.agencyId],
      references: [agencyTable.id],
    }),
    createdByUser: one(usersTable, {
      fields: [agencyTeamMemberInvitesTable.createdBy],
      references: [usersTable.id],
      relationName: "team_member_invite_created_by",
    }),
    acceptedByUser: one(usersTable, {
      fields: [agencyTeamMemberInvitesTable.acceptedBy],
      references: [usersTable.id],
      relationName: "team_member_invite_accepted_by",
    }),
  }),
)
