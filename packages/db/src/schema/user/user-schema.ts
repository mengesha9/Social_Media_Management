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
    .references(() => usersTable.id, { onDelete: 'cascade' })
    .notNull(),
  industry: text('industry').array().notNull(),
  hours: text('hours').notNull(),
  socialChannels: text('social_channels').array().notNull(),
  priorities: text('priorities').array().notNull(),
  hasBuiltFirstAgent: boolean('has_built_agent').notNull().default(false),
  hasStartedAgent: boolean('has_started_agent').notNull().default(false),
  hasMonitoredAgent: boolean('has_monitored_agent').notNull().default(false),
});

export const onboardingProcessTable = pgTable('onboarding_process', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  userId: uuid('user_id')
    .references(() => usersTable.id, { onDelete: 'cascade' })
    .notNull(),
  agentId: uuid('agent_id').references(() => agentsTable.id, {
    onDelete: 'cascade',
  }),
  isRegistered: boolean('is_registered').notNull().default(false),
  step: integer('step').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
