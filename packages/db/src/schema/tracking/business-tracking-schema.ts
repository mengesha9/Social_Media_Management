import { relations } from "drizzle-orm"
import {
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const arrEnum = pgEnum("annual_rec_rev_enum", ["monthly", "yearly"])
export const acvEnum = pgEnum("avg_cont_val_enum", ["monthly", "yearly"])
export const ltvEnum = pgEnum("lifetime_val_enum", ["monthly", "yearly"])

export type BusinessFile = {
  name: string
  path: string
  size: number
}

export const businessesTable = pgTable("businesses", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),

  name: text("name").notNull(),
  website: text("website"),

  brandType: text("brand_type").notNull(),
  brandVoice: text("brand_voice").notNull(),
  vertical: text("vertical").notNull(),
  postLength: text("post_length").notNull(),
  perspective: text("perspective").notNull(),
  targetAudience: text("target_audience").notNull(),
  conversionFunnel: text("conversion_funnel"),
  productDescription: text("product_description"),
  audienceInformation: text("audience_information"),
  pitchDirections: text("pitch_directions"),
  productExplanation: text("product_explanation"),
  agentFocus: text("agent_focus").notNull(),

  competitor: text("competitor"),
  contactList: text("contact_list"),
  inspirationWebsites: text("inspiration_websites")
    .array()
    .notNull()
    .default([]),
  inspirationAccounts: text("inspiration_accounts")
    .array()
    .notNull()
    .default([]),
  inspirationFiles: jsonb("inspiration_files")
    .array()
    .$type<BusinessFile[]>()
    .notNull()
    .default([]),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const businessRelations = relations(businessesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [businessesTable.userId],
    references: [usersTable.id],
  }),
  financials: one(businessFinancialsTable, {
    fields: [businessesTable.id],
    references: [businessFinancialsTable.businessId],
  }),
}))

export const businessFinancialsTable = pgTable("business_financials", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  businessId: uuid("business_id").references(() => businessesTable.id, {
    onDelete: "cascade",
  }),
  annualRecurringRevenue: arrEnum("annual_recurring_revenue").notNull(),
  averageContractValue: acvEnum("average_contract_value").notNull(),
  lifetimeValue: ltvEnum("lifetime_value").notNull(),

  referralSource: text("referral_source"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
