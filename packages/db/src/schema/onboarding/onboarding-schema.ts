import { relations } from "drizzle-orm"
import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "../character/character-schema"
import { agentsTable } from "../sigma/sigma-schema"

type TwitterCredentials = {
  username: string
  email: string
  password: string
}

export type BusinessFile = {
  name: string
  path: string
  size: number
  isImage: boolean
}

export const personalOrBrandEnum = pgEnum("personal_or_brand", ["personal", "brand"])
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

export const generationStatusEnum = pgEnum("generation_status", [
  "pending",
  "running",
  "completed",
  "refining",
  "failed",
])

export const platformEnum = pgEnum("platform", ["twitter", "linkedin"])

// ? TYPES FOR TWITTER GENERATION STEP DATA for cool ts stuff (i love drizzle so much for this)

export type ScrapingStepData = {
  name: string
  error: string | null | string[]
  progress: number
}

// Discriminated union type for generation step data
export type GenerationStepData = {
  scrapingTwitter: {
    data: ScrapingStepData[]
    totalProgress: number
    isSkipping: boolean
  }
  scrapingWebsite: {
    data: ScrapingStepData[]
    totalProgress: number
    isSkipping: boolean
  }
  scrapingLinkedIn: {
    data: ScrapingStepData[] // has 2 items
    totalProgress: number
    isSkipping: boolean
  }
  parseFiles: {
    data: ScrapingStepData[]
    totalProgress: number
    isSkipping: boolean
  }
  generation: {
    data: ScrapingStepData[] // has 4 items
    totalProgress: number
    isSkipping: boolean
  }
  fineTuning: {
    data: ScrapingStepData[] // has 5 items
    totalProgress: number
    isSkipping: boolean
  }
}

export type RefinementProgressObject = {
  postsFeedback: {
    totalProgress: number
    errors: string[]
  }
  repliesFeedback: {
    totalProgress: number
    errors: string[]
  }
  optimization: {
    totalProgress: number
    errors: string[]
  }
}

// ? END OF TYPES FOR TWITTER GENERATION STEP DATA

export const onboardingTable = pgTable("onboarding", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  platform: platformEnum("platform").notNull(),
  agentId: uuid("agent_id").references(() => agentsTable.id, {
    onDelete: "cascade",
  }),
  twitterCredentials: jsonb("twitter_credentials").$type<TwitterCredentials>(),

  // Basic Information
  personalOrBrand: personalOrBrandEnum("personal_or_brand").notNull(), // is this agent for a personal or company brand?
  name: text("name").notNull(), // name of the character
  shortDescription: text("short_description"), // in 1-3 sentences, what do you/your organization do?
  background: text("background"), // Briefly, what is your background? (only if personalOrBrand is personal)
  serviceDescription: text("service_description"), // If applicable what is the main service or value you offer?
  location: text("location"), // where are you/your organization located?
  industry: text("industry"), // what industry are you/your organization in?

  // LinkedIn-specific professional fields
  professionalTitle: text("professional_title"), // current job title or professional role
  companyOrOrganization: text("company_or_organization"), // where you currently work or professional affiliation
  yearsOfExperience: text("years_of_experience"), // level of professional experience

  // Goals
  overallGoals: overallGoalsEnum("overall_goals").array().notNull().default([]), // what are your overall goals with this persona?
  audienceTarget: text("audience_target"), // who is your target audience?
  targetFunnel: text("target_funnel"), // What is the target funnel you are looking to drive users through? (only if funnel goal is selected)
  accountGrowthGoals: text("account_growth_goals"), // How would you like to grow your social media accounts? (only if account growth goal is selected)?
  productDescription: text("product_description"), // How would you describe the product or service you offer? (only if sales goal is selected)?
  productValueProposition: text("product_value_proposition"), // What is the value proposition of your product or service? (only if sales goal is selected)?
  brandAwarenessFeatures: text("brand_awareness_features"), // What aspects of your brand are you looking to bring awareness to? (only if brand awareness goal is selected)?
  additionalGoals: text("additional_goals"), // Any additional goals you want to add?

  // LinkedIn-specific goals fields
  thoughtLeadershipFocus: text("thought_leadership_focus"), // what topics to be known for
  professionalObjectives: text("professional_objectives"), // specific professional outcomes
  contentStrategy: text("content_strategy"), // type of content to focus on

  // Voice and Tone
  phrases: text("phrases").array().notNull().default([]), // Do you have any phrases or mottos your persona should use?

  // Personality sliders
  humorScale: integer("humor_scale").notNull().default(50), // 0 = no humor, 100 = comedian
  sarcasmScale: integer("sarcasm_scale").notNull().default(50), // 0 = no sarcasm, 100 = sarcastic
  imaginationScale: integer("imagination_scale").notNull().default(50), // 0 = facts only, no imagination, 100 = creative
  optimismScale: integer("optimism_scale").notNull().default(50), // 0 = a true cynic, 100 = very optimistic
  empathyScale: integer("empathy_scale").notNull().default(50), // 0 = objective, 100 = deeply empathetic
  humilityScale: integer("humility_scale").notNull().default(50), // 0 = arrogant, 100 = humble

  // Written language sliders (NOT USED)
  languageFormalityScale: integer("language_formality_scale").notNull().default(50), // 0 = casual slang, 100 = extremely formal
  languageConcisionScale: integer("language_concision_scale").notNull().default(50), // 0 = verbose, 100 = concise
  languageComplexityScale: integer("language_complexity_scale").notNull().default(50), // 0 = simple, 100 = complex
  languageEmojiScale: integer("language_emoji_scale").notNull().default(50), // 0 = no emojis, 100 = emoji-heavy

  typicalPostLength: integer("typical_post_length").array().notNull().default([15, 50]), // [min, max] 8 <= min < max <= 70,  this is character count / 4

  typicalReplyLength: integer("typical_reply_length").array().notNull().default([15, 50]), // [min, max] 8 <= min < max <= 70,  this is character count / 4

  additionalVoiceInfo: text("additional_voice_info"), // Anything else you would like to add to your personas voice and personality?

  // LinkedIn-specific voice fields
  communicationApproach: text("communication_approach"), // how you prefer to communicate professionally
  professionalTone: text("professional_tone"), // tone to maintain in professional communications
  contentTypes: text("content_types"), // types of content you prefer to share
  commentStyle: text("comment_style"), // how you prefer to engage in comments
  storytellingApproach: text("storytelling_approach"), // how you incorporate storytelling
  thoughtLeadershipStyle: text("thought_leadership_style"), // approach to sharing thought leadership

  // References
  mainTwitterAccount: text("main_twitter_account"),
  otherTwitterAccounts: text("other_twitter_accounts").array().notNull().default([]),
  websites: text("websites").array().notNull().default([]),
  referenceFiles: jsonb("reference_files").$type<BusinessFile[]>().notNull().default([]),
  linkedinUrl: text("linkedin_url"),
  additionalReferencesInfo: text("additional_references_info"), // Anything else you would like your persona to know?

  // LinkedIn-specific reference fields
  linkedinInfluencers: text("linkedin_influencers"), // LinkedIn thought leaders whose style you admire
  peopleToEmulate: text("people_to_emulate"), // professionals whose communication style you respect
  competitors: text("competitors"), // others in your professional space to differentiate from
  otherWebsites: text("other_websites"), // website, company site, portfolio, or other professional online presence

  // for generation progress
  characterId: uuid("character_id").references(() => charactersTable.id, {
    onDelete: "cascade",
  }),
  generationStatus: generationStatusEnum("generation_status").notNull().default("pending"),
  generationStepData: jsonb("generation_step_data")
    .$type<GenerationStepData | RefinementProgressObject>()
    .notNull()
    .default({} as GenerationStepData),
  generationStartedAt: timestamp("generation_started_at"),
  generationCompletedAt: timestamp("generation_completed_at"),
  refinementCount: integer("refinement_count").notNull().default(0),

  notifyUserOnComplete: boolean("notify_user_on_complete").notNull().default(false),

  // behavior stuff
  postBehavior: text("post_behavior").notNull().default("approval"),
  likeBehavior: text("like_behavior").notNull().default("approval"),
  replyBehavior: text("reply_behavior").notNull().default("approval"),
  quoteBehavior: text("quote_behavior").notNull().default("approval"),
  repostBehavior: text("repost_behavior").notNull().default("approval"),
  postFrequency: integer("post_frequency").notNull().default(12),
  likeFrequency: integer("like_frequency").notNull().default(12),
  replyFrequency: integer("reply_frequency").notNull().default(12),
  quoteFrequency: integer("quote_frequency").notNull().default(12),
  repostFrequency: integer("repost_frequency").notNull().default(12),

  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const onboardingRelations = relations(onboardingTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [onboardingTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [onboardingTable.agentId],
    references: [agentsTable.id],
  }),
}))
