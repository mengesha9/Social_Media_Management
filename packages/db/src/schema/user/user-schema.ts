import {
  boolean,
  integer,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { agentsTable } from '../agent/agent-schema';

const authSchema = pgSchema('auth');
export const users = authSchema.table('users', {
  id: uuid('id').primaryKey(),
});

export const userPlans = pgEnum('user_plans', ['free', 'hourly', 'monthly']);

export const usersTable = pgTable('users', {
  id: uuid('id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  emailVerified: boolean('email_verified').notNull().default(false),
  stripeCustomerId: text('stripe_customer_id').notNull().unique(),
  plan: userPlans('plan').notNull().default('free'),
  timezone: text('timezone').notNull().default('America/New_York'),
  agentLimit: integer('agent_limit').notNull().default(1),
});

export const usersOnboardingTable = pgTable('user_onboarding', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  industry: text('industry').array().notNull(),
  hours: text('hours').notNull(),
  socialChannels: text('social_channels').array().notNull(),
  priorities: text('priorities').array().notNull(),
  hasBuiltFirstAgent: boolean('has_built_agent').notNull().default(false),
  hasStartedAgent: boolean('has_started_agent').notNull().default(false),
  hasMonitoredAgent: boolean('has_monitored_agent').notNull().default(false),
});

export const landingContactTable = pgTable('landing_contact', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  companyName: text('company_name').notNull(),
  jobTitle: text('job_title').notNull(),
  note: text('note').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const userEmailFooterTable = pgTable('user_email_footer', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const onboardingProcessTable = pgTable('onboarding_process', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  userId: uuid('user_id')
    .references(() => usersTable.id, { onDelete: 'cascade' })
    .notNull(),
  agentId: uuid('agent_id').references(() => agentsTable.id, {
    onDelete: 'cascade',
  }),
  businessGoalsId: uuid('business_goals_id').references(
    () => businessGoalsTable.id,
    {
      onDelete: 'cascade',
    }
  ),
  isRegistered: boolean('is_registered').notNull().default(false),
  isWeekOneComplete: boolean('is_week_one_complete').notNull().default(false),
  displayBusinessInterest: boolean('display_business_interest')
    .notNull()
    .default(false),
  step: integer('step').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const businessGoalsTable = pgTable('business_goals', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  brandType: text('brand_type').notNull(),
  businessName: text('business_name').notNull(),
  businessWebsite: text('business_website'),
  brandVoice: text('brand_voice').notNull(),
  vertical: text('vertical').notNull(),
  postLength: text('post_length').notNull(),
  perspective: text('perspective').notNull(),
  targetAudience: text('target_audience').notNull(),
  conversionFunnel: text('conversion_funnel').notNull(),
  productDescription: text('product_description').notNull(),
  audienceInformation: text('audience_information').notNull(),
  pitchDirections: text('pitch_directions').notNull(),
  productExplanation: text('product_explanation').notNull(),
  agentFocus: text('agent_focus').notNull(),
  competitor: text('competitor').notNull(),
  contactList: text('contact_list').notNull(),
  inspirationWebsites: text('inspiration_websites')
    .array()
    .notNull()
    .default([]),
  inspirationAccounts: text('inspiration_accounts')
    .array()
    .notNull()
    .default([]),
  inspirationFiles: text('inspiration_files').array().notNull().default([]),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
