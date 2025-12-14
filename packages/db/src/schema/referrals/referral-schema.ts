import { relations } from "drizzle-orm"
import {
  boolean,
  decimal,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

// Enums for referral system
export const referralStatusEnum = pgEnum("referral_status", [
  "signup", // Referred user signed up
  "verified", // Referred user verified email
  "activated", // Referred user completed onboarding + first post/agent
])

export const rewardTypeEnum = pgEnum("reward_type", [
  "credit", // Platform credit in dollars
  "cash", // Cash payout
  "discount", // Percentage discount
])

export const rewardStatusEnum = pgEnum("reward_status", [
  "pending", // Reward not yet earned
  "earned", // Reward earned but not paid out
  "paid", // Reward has been paid/applied
  "cancelled", // Reward cancelled (e.g., referred user churned)
])

export const referralTierEnum = pgEnum("referral_tier", [
  "tier_1", // 1-3 successful referrals
  "tier_2", // 4-9 successful referrals
  "tier_3", // 10+ successful referrals
])

// Table: referral_codes
// Stores unique referral codes for each agency/user
export const referralCodesTable = pgTable(
  "referral_codes",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    userId: uuid("user_id")
      .references(() => usersTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    code: text("code").notNull().unique(), // Unique referral code (e.g., "AGENCY123")
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("referral_codes_user_id_idx").on(table.userId),
    codeIdx: index("referral_codes_code_idx").on(table.code),
  }),
)

// Table: referrals
// Tracks individual referrals from one agency to another
export const referralsTable = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    referrerId: uuid("referrer_id")
      .references(() => usersTable.id, {
        onDelete: "cascade",
      })
      .notNull(), // User who made the referral
    referredUserId: uuid("referred_user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }), // User who was referred (null until they complete signup)
    // NOTE: Using "set null" instead of "cascade" to preserve referral history
    // even if the referred user deletes their account. This ensures lifetime earnings
    // and rewards remain intact.
    referralCode: text("referral_code")
      .references(() => referralCodesTable.code, {
        onDelete: "set null",
      })
      .notNull(),
    status: referralStatusEnum("status").notNull().default("signup"),

    // Metadata
    referredEmail: text("referred_email"), // Email captured at signup
    referredName: text("referred_name"), // Name captured at signup

    // Milestone timestamps
    signupAt: timestamp("signup_at"), // When referred user signed up
    verifiedAt: timestamp("verified_at"), // When referred user verified email
    activatedAt: timestamp("activated_at"), // When referred user completed onboarding + first action

    // Notes and admin overrides
    notes: text("notes"),
    adminOverride: boolean("admin_override").default(false), // If admin manually adjusted

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    referrerIdIdx: index("referrals_referrer_id_idx").on(table.referrerId),
    referredUserIdIdx: index("referrals_referred_user_id_idx").on(table.referredUserId),
    statusIdx: index("referrals_status_idx").on(table.status),
    // Ensure a user can only be referred once
    uniqueReferredUser: unique("unique_referred_user").on(table.referredUserId),
  }),
)

// Table: referral_rewards
// Tracks rewards earned by referrers
export const referralRewardsTable = pgTable(
  "referral_rewards",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    referralId: uuid("referral_id")
      .references(() => referralsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    referrerId: uuid("referrer_id")
      .references(() => usersTable.id, {
        onDelete: "cascade",
      })
      .notNull(),

    // Reward details
    rewardType: rewardTypeEnum("reward_type").notNull(),
    rewardAmount: decimal("reward_amount", { precision: 10, scale: 2 }), // Dollar amount for credit/cash
    rewardPercentage: integer("reward_percentage"), // Percentage for discount
    rewardDescription: text("reward_description").notNull(), // Human-readable description

    // Status and tier
    status: rewardStatusEnum("status").notNull().default("pending"),
    tierAtEarning: referralTierEnum("tier_at_earning"), // Which tier the referrer was at when earning

    // Payment tracking
    paidAt: timestamp("paid_at"),
    paymentMethod: text("payment_method"), // e.g., "stripe_transfer", "platform_credit", "manual"
    paymentReference: text("payment_reference"), // External payment ID or reference

    // Timestamps
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    referralIdIdx: index("referral_rewards_referral_id_idx").on(table.referralId),
    referrerIdIdx: index("referral_rewards_referrer_id_idx").on(table.referrerId),
    statusIdx: index("referral_rewards_status_idx").on(table.status),
  }),
)

// Table: referral_tier_config
// Stores configuration for referral tiers (admin-configurable)
export const referralTierConfigTable = pgTable("referral_tier_config", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  tier: referralTierEnum("tier").notNull().unique(),
  minReferrals: integer("min_referrals").notNull(), // Minimum activated referrals to reach this tier
  maxReferrals: integer("max_referrals"), // Maximum referrals for this tier (null for unlimited)

  // Rewards for signup milestone
  signupRewardType: rewardTypeEnum("signup_reward_type"),
  signupRewardAmount: decimal("signup_reward_amount", { precision: 10, scale: 2 }),
  signupRewardDescription: text("signup_reward_description"),

  // Rewards for verification milestone
  verificationRewardType: rewardTypeEnum("verification_reward_type"),
  verificationRewardAmount: decimal("verification_reward_amount", { precision: 10, scale: 2 }),
  verificationRewardDescription: text("verification_reward_description"),

  // Rewards for activation milestone (the main reward)
  activationRewardType: rewardTypeEnum("activation_reward_type").notNull(),
  activationRewardAmount: decimal("activation_reward_amount", { precision: 10, scale: 2 }),
  activationRewardPercentage: integer("activation_reward_percentage"),
  activationRewardDescription: text("activation_reward_description").notNull(),

  // For referred user
  referredUserRewardType: rewardTypeEnum("referred_user_reward_type"),
  referredUserRewardAmount: decimal("referred_user_reward_amount", { precision: 10, scale: 2 }),
  referredUserRewardPercentage: integer("referred_user_reward_percentage"),
  referredUserRewardDescription: text("referred_user_reward_description"),

  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

// Relations
export const referralCodesRelations = relations(referralCodesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [referralCodesTable.userId],
    references: [usersTable.id],
  }),
  referrals: many(referralsTable),
}))

export const referralsRelations = relations(referralsTable, ({ one, many }) => ({
  referrer: one(usersTable, {
    fields: [referralsTable.referrerId],
    references: [usersTable.id],
    relationName: "referrer",
  }),
  referredUser: one(usersTable, {
    fields: [referralsTable.referredUserId],
    references: [usersTable.id],
    relationName: "referredUser",
  }),
  referralCode: one(referralCodesTable, {
    fields: [referralsTable.referralCode],
    references: [referralCodesTable.code],
  }),
  rewards: many(referralRewardsTable),
}))

export const referralRewardsRelations = relations(referralRewardsTable, ({ one }) => ({
  referral: one(referralsTable, {
    fields: [referralRewardsTable.referralId],
    references: [referralsTable.id],
  }),
  referrer: one(usersTable, {
    fields: [referralRewardsTable.referrerId],
    references: [usersTable.id],
  }),
}))
