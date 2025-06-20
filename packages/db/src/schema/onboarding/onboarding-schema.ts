import { relations } from "drizzle-orm"
import {
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

type TwitterCredentials = {
  username: string
  email: string
  password: string
}

type BusinessFile = {
  name: string
  path: string
  size: number
  isImage?: boolean
}

export const brandTypeEnum = pgEnum("brand_type", ["personal", "business"])
export const postLengthEnum = pgEnum("post_length", [
  "short",
  "medium",
  "long",
  "no-preference",
])

export const postPerspectiveEnum = pgEnum("post_perspective", [
  "first-person",
  "third-person",
  "no-preference",
])

export const onboardingTable = pgTable("onboarding", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id)
    .notNull(),
  twitterCredentials: jsonb("twitter_credentials").$type<TwitterCredentials>(),

  brandType: brandTypeEnum("brand_type").notNull(),
  brandName: text("brand_name").notNull(),
  brandWebsiteUrl: text("brand_website_url"),
  brandIndustry: text("brand_industry").notNull(),
  ageRangeTarget: text("age_range_target").notNull(),

  postLengthPreference: postLengthEnum("post_length_preference").notNull(),
  postPerspectivePreference: postPerspectiveEnum(
    "post_perspective_preference"
  ).notNull(),

  topicPreference: text("topic_preference"),
  targetAudience: text("target_audience"),
  ifSellingDescription: text("if_selling_description"),
  shouldConvertIfSoHow: text("should_convert_if_so_how"),
  otherAudienceInformation: text("other_audience_information"),

  // sliders
  formality: integer("formality").notNull().default(50), // 0 is casual, 100 is formal
  creativity: integer("creativity").notNull().default(50), // 0 is literal, 100 is creative
  educative: integer("educative").notNull().default(50), // 0 is not educative, 100 is educative
  conversational: integer("conversational").notNull().default(50), // 0 is standalone thoughts, 100 is conversational
  friendly: integer("friendly").notNull().default(50), // 0 is neutral, 100 is friendly
  humorous: integer("humorous").notNull().default(50), // 0 is serious, 100 is humorous

  // inspiration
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

  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const onboardingRelations = relations(onboardingTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [onboardingTable.userId],
    references: [usersTable.id],
  }),
}))
