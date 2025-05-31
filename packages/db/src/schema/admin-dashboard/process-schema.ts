import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { elizaAgentTable } from '../eliza/eliza-schema';
import { businessesTable } from '../tracking/business-tracking-schema';
import { usersTable } from '../user/user-schema';

type Credentials = {
  twitterUsername: string;
  twitterEmail: string;
  twitterPassword: string;
};

export const processTable = pgTable('onboarding_process', {
  id: uuid('id').primaryKey().notNull().defaultRandom(),
  userId: uuid('user_id')
    .references(() => usersTable.id, { onDelete: 'cascade' })
    .notNull(),
  agentId: uuid('agent_id').references(() => elizaAgentTable.id, {
    onDelete: 'cascade',
  }),
  businessId: uuid('business_id').references(() => businessesTable.id, {
    onDelete: 'cascade',
  }),
  displayBusinessInterest: boolean('display_business_interest')
    .notNull()
    .default(false),
  step: integer('step').notNull(),
  credentials: jsonb('credentials').$type<Credentials>().notNull().default({
    twitterUsername: '',
    twitterEmail: '',
    twitterPassword: '',
  }),
  displayGeneration: boolean('display_generation').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  notes: text('notes').array().notNull().default([]),
});
