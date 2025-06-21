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

export const personalOrBrandEnum = pgEnum("personal_or_brand", [
  "personal",
  "brand",
])
export const overallGoalsEnum = pgEnum("overall_goals", [
  "brand awareness",
  "sales",
  "funnel",
  "account growth",
])
export const typicalPostLengthEnum = pgEnum("typical_post_length", [
  "short",
  "medium",
  "long",
  "no-preference",
])

export const onboardingTable = pgTable("onboarding", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id)
    .notNull(),
  twitterCredentials: jsonb("twitter_credentials").$type<TwitterCredentials>(),

  // Basic Information
  personalOrBrand: personalOrBrandEnum("personal_or_brand").notNull(),
  name: text("name").notNull(),
  shortDescription: text("short_description"),
  background: text("background"),
  serviceDescription: text("service_description"),
  location: text("location"),
  industry: text("industry"),

  // Goals
  overallGoals: overallGoalsEnum("overall_goals").array().notNull().default([]),
  audienceTarget: text("audience_target"),
  targetFunnel: text("target_funnel"),
  accountGrowthGoals: text("account_growth_goals"),
  productDescription: text("product_description"),
  productValueProposition: text("product_value_proposition"),
  promotionalMessage: text("promotional_message"),
  brandAwarenessFeatures: text("brand_awareness_features"),
  additionalGoals: text("additional_goals"),

  // Voice and Tone
  phrases: text("phrases").array().notNull().default([]),

  // Personality sliders
  humorScale: integer("humor_scale").notNull().default(50), // 0 = no humor, 100 = comedian
  sarcasmScale: integer("sarcasm_scale").notNull().default(50), // 0 = no sarcasm, 100 = sarcastic
  imaginationScale: integer("imagination_scale").notNull().default(50), // 0 = facts only, no imagination, 100 = creative
  optimismScale: integer("optimism_scale").notNull().default(50), // 0 = a true cynic, 100 = very optimistic
  empathyScale: integer("empathy_scale").notNull().default(50), // 0 = objective, 100 = deeply empathetic
  humilityScale: integer("humility_scale").notNull().default(50), // 0 = arrogant, 100 = humble

  // Written language sliders
  languageFormalityScale: integer("language_formality_scale")
    .notNull()
    .default(50), // 0 = casual slang, 100 = extremely formal
  languageConcisionScale: integer("language_concision_scale")
    .notNull()
    .default(50), // 0 = verbose, 100 = concise
  languageComplexityScale: integer("language_complexity_scale")
    .notNull()
    .default(50), // 0 = simple, 100 = complex
  languageEmojiScale: integer("language_emoji_scale").notNull().default(50), // 0 = no emojis, 100 = emoji-heavy

  typicalPostLength: typicalPostLengthEnum("typical_post_length").notNull(),
  additionalVoiceInfo: text("additional_voice_info"),

  // References
  mainTwitterAccount: text("main_twitter_account"),
  otherTwitterAccounts: text("other_twitter_accounts")
    .array()
    .notNull()
    .default([]),
  websites: text("websites").array().notNull().default([]),
  additionalReferencesInfo: text("additional_references_info"),

  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const onboardingRelations = relations(onboardingTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [onboardingTable.userId],
    references: [usersTable.id],
  }),
}))
