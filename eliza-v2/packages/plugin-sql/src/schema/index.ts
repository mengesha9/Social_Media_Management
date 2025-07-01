// import {
//   boolean,
//   integer,
//   pgEnum,
//   pgSchema,
//   pgTable,
//   text,
//   timestamp,
//   uuid,
// } from 'drizzle-orm/pg-core';

// const authSchema = pgSchema('auth');
// export const authUsers = authSchema.table('users', {
//   id: uuid('id').primaryKey(),
// });

// export const userPlans = pgEnum('user_plans', ['free', 'monthly']);

// export const publicUsers = pgTable('users', {
//   id: uuid('id')
//     .primaryKey()
//     .references(() => authUsers.id, { onDelete: 'cascade' })
//     .notNull(),
//   fullName: text('full_name').notNull(),
//   email: text('email').notNull(),
//   createdAt: timestamp('created_at').notNull().defaultNow(),
//   emailVerified: boolean('email_verified').notNull().default(false),
//   plan: userPlans('plan').notNull().default('free'),
//   timezone: text('timezone').notNull().default('America/New_York'),
//   agentLimit: integer('agent_limit').notNull().default(1),
// });

import {
  elizaAgentTable,
  elizaCacheTable,
  elizaComponentTable,
  elizaEmbeddingTable,
  elizaEntityTable,
  elizaLogTable,
  elizaMemoryTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaTaskTable,
  elizaWorldTable,
  eq,
  inArray,
  and,
  cosineDistance,
  count,
  desc,
  gte,
  lte,
  or,
  sql,
} from '@squib/db';

export { elizaAgentTable as agentTable };
export { elizaCacheTable as cacheTable };
export { elizaComponentTable as componentTable };
export { elizaEmbeddingTable as embeddingTable };
export { elizaEntityTable as entityTable };
export { elizaLogTable as logTable };
export { elizaMemoryTable as memoryTable };
export { elizaParticipantTable as participantTable };
export { elizaRelationshipTable as relationshipTable };
export { elizaRoomTable as roomTable };
export { elizaWorldTable as worldTable };
export { elizaTaskTable as taskTable };
export { and, cosineDistance, count, desc, eq, gte, inArray, lte, or, sql };

// export { agentTable } from './agent';
// export { cacheTable } from './cache';
// export { componentTable } from './component';
// export { embeddingTable } from './embedding';
// export { entityTable } from './entity';
// export { logTable } from './log';
// export { memoryTable } from './memory';
// export { participantTable } from './participant';
// export { relationshipTable } from './relationship';
// export { roomTable } from './room';
// export { worldTable } from './world';
// export { taskTable } from './tasks';

// // Central database tables
// export { messageServerTable } from './messageServer';
// export { channelTable } from './channel';
// export { messageTable } from './message';
// export { channelParticipantsTable } from './channelParticipant';
// export { serverAgentsTable } from './serverAgent';
