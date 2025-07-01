import {
  type Agent,
  type Component,
  DatabaseAdapter,
  type Entity,
  type Memory,
  type MemoryMetadata,
  type Participant,
  type Relationship,
  type Room,
  type Task,
  type UUID,
  type World,
  type Log,
  logger,
  TaskMetadata,
  ChannelType,
  RoomMetadata,
  MessageExample,
} from '@elizaos/core';
import { v4 } from 'uuid';
import { DIMENSION_MAP, type EmbeddingDimensionColumn } from './schema/embedding';

import type { DrizzleDatabase } from './types';
import {
  db,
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
  elizaAgentTable,
  elizaComponentTable,
  elizaEntityTable,
  elizaLogTable,
  elizaParticipantTable,
  elizaRelationshipTable,
  elizaRoomTable,
  elizaTaskTable,
  elizaWorldTable,
  elizaEmbeddingTable,
  elizaMemoryTable,
  elizaCacheTable,
} from '@squib/db';
import { PgTransaction } from 'drizzle-orm/pg-core';
import { PostgresJsDatabase, PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import { ExtractTablesWithRelations } from 'drizzle-orm';

// Define the metadata type inline since we can't import it
/**
 * Represents metadata information about memory.
 * @typedef {Object} MemoryMetadata
 * @property {string} type - The type of memory.
 * @property {string} [source] - The source of the memory.
 * @property {UUID} [sourceId] - The ID of the source.
 * @property {string} [scope] - The scope of the memory.
 * @property {number} [timestamp] - The timestamp of the memory.
 * @property {string[]} [tags] - The tags associated with the memory.
 * @property {UUID} [documentId] - The ID of the document associated with the memory.
 * @property {number} [position] - The position of the memory.
 */

/**
 * Abstract class representing a base Drizzle adapter for working with databases.
 * This adapter provides a comprehensive set of methods for interacting with a database
 * using Drizzle ORM. It implements the DatabaseAdapter interface and handles operations
 * for various entity types including agents, entities, components, memories, rooms,
 * participants, relationships, tasks, and more.
 *
 * The adapter includes built-in retry logic for database operations, embedding dimension
 * management, and transaction support. Concrete implementations must provide the
 * withDatabase method to execute operations against their specific database.
 *
 * @template TDrizzleDatabase - The type of Drizzle operations supported by the adapter.
 */

export abstract class BaseDrizzleAdapter<
  TDrizzleDatabase extends DrizzleDatabase,
> extends DatabaseAdapter<TDrizzleDatabase> {
  protected readonly maxRetries: number = 3;
  protected readonly baseDelay: number = 1000;
  protected readonly maxDelay: number = 10000;
  protected readonly jitterMax: number = 1000;
  protected embeddingDimension: EmbeddingDimensionColumn = DIMENSION_MAP[384];

  protected abstract withDatabase<T>(operation: () => Promise<T>): Promise<T>;
  public abstract init(): Promise<void>;
  public abstract close(): Promise<void>;

  protected agentId: UUID;

  /**
   * Constructor for creating a new instance of Agent with the specified agentId.
   *
   * @param {UUID} agentId - The unique identifier for the agent.
   */
  constructor(agentId: UUID) {
    super();
    this.agentId = agentId;
  }

  /**
   * Executes the given operation with retry logic.
   * @template T
   * @param {() => Promise<T>} operation - The operation to be executed.
   * @returns {Promise<T>} A promise that resolves with the result of the operation.
   */
  protected async withRetry<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: Error = new Error('Unknown error');

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;

        if (attempt < this.maxRetries) {
          const backoffDelay = Math.min(this.baseDelay * 2 ** (attempt - 1), this.maxDelay);

          const jitter = Math.random() * this.jitterMax;
          const delay = backoffDelay + jitter;

          logger.warn(`Database operation failed (attempt ${attempt}/${this.maxRetries}):`, {
            error: error instanceof Error ? error.message : String(error),
            nextRetryIn: `${(delay / 1000).toFixed(1)}s`,
          });

          await new Promise((resolve) => setTimeout(resolve, delay));
        } else {
          logger.error('Max retry attempts reached:', {
            error: error instanceof Error ? error.message : String(error),
            totalAttempts: attempt,
          });
          throw error instanceof Error ? error : new Error(String(error));
        }
      }
    }

    throw lastError;
  }

  /**
   * Asynchronously ensures that an agent exists by checking if an agent with the same name already exists in the system.
   * If the agent does not exist, it will be created with the provided data.
   *
   * @param {Partial<Agent>} agent - The partial data of the agent to ensure its existence.
   * @returns {Promise<void>} - A promise that resolves when the agent is successfully ensured.
   * @throws {Error} - If the agent name is not provided or if there is an issue creating the agent.
   */
  async ensureAgentExists(agent: Partial<Agent>): Promise<Agent> {
    if (!agent.name) {
      throw new Error('Agent name is required');
    }

    // Only do this check if agent has id
    if (agent.id) {
      const agents = await this.getAgents();

      const existingAgentId = agents.find((a) => a.id === agent.id)?.id;

      if (existingAgentId) {
        const existingAgent = (await this.getAgent(existingAgentId)) as Agent;
        return existingAgent;
      }
    }

    const newAgent: Agent = {
      ...agent,
      id: crypto.randomUUID(),
    } as Agent;

    await this.createAgent(newAgent);

    return newAgent;
  }

  /**
   * Asynchronously ensures that the given embedding dimension is valid for the agent.
   *
   * @param {number} dimension - The dimension to ensure for the embedding.
   * @returns {Promise<void>} - Resolves once the embedding dimension is ensured.
   */
  async ensureEmbeddingDimension(dimension: number) {
    return this.withDatabase(async () => {
      const existingMemory = await db
        .select()
        .from(elizaMemoryTable)
        .innerJoin(elizaEmbeddingTable, eq(elizaEmbeddingTable.memoryId, elizaMemoryTable.id))
        .where(eq(elizaMemoryTable.agentId, this.agentId))
        .limit(1);

      if (existingMemory.length > 0) {
        Object.entries(DIMENSION_MAP).find(
          ([_, colName]) => (existingMemory[0] as any).embeddings[colName] !== null
        );
        // We don't actually need to use usedDimension for now, but it's good to know it's there.
      }

      this.embeddingDimension = DIMENSION_MAP[dimension];
    });
  }

  /**
   * Asynchronously retrieves an agent by their ID from the database.
   * @param {UUID} agentId - The ID of the agent to retrieve.
   * @returns {Promise<Agent | null>} A promise that resolves to the retrieved agent or null if not found.
   */
  async getAgent(agentId: UUID): Promise<Agent | null> {
    return this.withDatabase(async () => {
      const rows = await db
        .select()
        .from(elizaAgentTable)
        .where(eq(elizaAgentTable.id, agentId))
        .limit(1);

      if (rows.length === 0) return null;

      const row = rows[0];
      return {
        ...row,
        username: row.username || '',
        id: row.id as UUID,
        system: row.system === null ? undefined : row.system,
        bio: row.bio === null ? '' : row.bio,
      };
    });
  }

  /**
   * Asynchronously retrieves a list of agents from the database.
   *
   * @returns {Promise<Partial<Agent>[]>} A Promise that resolves to an array of Agent objects.
   */
  async getAgents(): Promise<Partial<Agent>[]> {
    return this.withDatabase(async () => {
      const rows = await db
        .select({
          id: elizaAgentTable.id,
          name: elizaAgentTable.name,
          bio: elizaAgentTable.bio,
        })
        .from(elizaAgentTable);
      return rows.map((row) => ({
        ...row,
        id: row.id as UUID,
        bio: row.bio === null ? '' : row.bio,
      }));
    });
  }
  /**
   * Asynchronously creates a new agent record in the database.
   *
   * @param {Partial<Agent>} agent The agent object to be created.
   * @returns {Promise<boolean>} A promise that resolves to a boolean indicating the success of the operation.
   */
  async createAgent(agent: Agent): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        await db.transaction(async (tx) => {
          // Create agent without userId for now to avoid foreign key constraint
          await tx.insert(elizaAgentTable).values({
            ...agent,
            userId: agent.settings?.USER_ID, // Skip user association for now
          });
        });

        logger.debug('Agent created successfully:', {
          agentId: agent.id,
        });
        return true;
      } catch (error) {
        logger.error('Error creating agent:', {
          error: error instanceof Error ? error.message : String(error),
          agentId: agent.id,
        });
        return false;
      }
    });
  }

  /**
   * Updates an agent in the database with the provided agent ID and data.
   * @param {UUID} agentId - The unique identifier of the agent to update.
   * @param {Partial<Agent>} agent - The partial agent object containing the fields to update.
   * @returns {Promise<boolean>} - A boolean indicating if the agent was successfully updated.
   */
  async updateAgent(agentId: UUID, agent: Partial<Agent>): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        if (!agentId) {
          throw new Error('Agent ID is required for update');
        }

        await db.transaction(async (tx) => {
          // Handle settings update if present
          if (agent?.settings) {
            agent.settings = await this.mergeAgentSettings(tx as any, agentId, agent.settings);
          }

          await tx
            .update(elizaAgentTable)
            .set({
              ...agent,
              updatedAt: new Date().getTime() as number,
            })
            .where(eq(elizaAgentTable.id, agentId));
        });

        logger.debug('Agent updated successfully:', {
          agentId,
        });
        return true;
      } catch (error) {
        logger.error('Error updating agent:', {
          error: error instanceof Error ? error.message : String(error),
          agentId,
          agent,
        });
        return false;
      }
    });
  }

  /**
   * Merges updated agent settings with existing settings in the database,
   * with special handling for nested objects like secrets.
   * @param tx - The database transaction
   * @param agentId - The ID of the agent
   * @param updatedSettings - The settings object with updates
   * @returns The merged settings object
   * @private
   */
  private async mergeAgentSettings(
    tx: TDrizzleDatabase,
    agentId: UUID,
    updatedSettings: any
  ): Promise<any> {
    // First get the current agent data
    const currentAgent = await tx
      .select({ settings: elizaAgentTable.settings })
      .from(elizaAgentTable)
      .where(eq(elizaAgentTable.id, agentId as string))
      .limit(1);

    const currentSettings =
      currentAgent.length > 0 && currentAgent[0].settings ? currentAgent[0].settings : {};

    const deepMerge = (target: any, source: any): any => {
      // If source is explicitly null, it means the intention is to set this entire branch to null (or delete if top-level handled by caller).
      // For recursive calls, if a sub-object in source is null, it effectively means "remove this sub-object from target".
      // However, our primary deletion signal is a *property value* being null within an object.
      if (source === null) {
        // If the entire source for a given key is null, we treat it as "delete this key from target"
        // by returning undefined, which the caller can use to delete the key.
        return undefined;
      }

      // If source is an array or a primitive, it replaces the target value.
      if (Array.isArray(source) || typeof source !== 'object') {
        return source;
      }

      // Initialize output. If target is not an object, start with an empty one to merge source into.
      const output =
        typeof target === 'object' && target !== null && !Array.isArray(target)
          ? { ...target }
          : {};

      let isEmpty = true; // Flag to track if the resulting object is empty
      for (const key of Object.keys(source)) {
        // Iterate over source keys
        const sourceValue = source[key];

        if (sourceValue === null) {
          // If a value in source is null, delete the corresponding key from output.
          delete output[key];
        } else if (typeof sourceValue === 'object' && !Array.isArray(sourceValue)) {
          // If value is an object, recurse.
          const nestedMergeResult = deepMerge(output[key], sourceValue);
          if (nestedMergeResult === undefined) {
            // If recursive merge resulted in undefined (meaning the nested object should be deleted)
            delete output[key];
          } else {
            output[key] = nestedMergeResult;
            isEmpty = false; // The object is not empty if it has a nested object
          }
        } else {
          // Primitive or array value from source, assign it.
          output[key] = sourceValue;
          isEmpty = false; // The object is not empty
        }
      }

      // After processing all keys from source, check if output became empty.
      // An object is empty if all its keys were deleted or resulted in undefined.
      // This is a more direct check than iterating 'output' after building it.
      if (Object.keys(output).length === 0) {
        // If the source itself was not an explicitly empty object,
        // and the merge resulted in an empty object, signal deletion.
        if (!(typeof source === 'object' && source !== null && Object.keys(source).length === 0)) {
          return undefined; // Signal to delete this (parent) key if it became empty.
        }
      }

      return output;
    }; // End of deepMerge

    const finalSettings = deepMerge(currentSettings, updatedSettings);
    // If the entire settings object becomes undefined (e.g. all keys removed),
    // return an empty object instead of undefined/null to keep the settings field present.
    return finalSettings === undefined ? {} : finalSettings;
  }

  /**
   * Asynchronously deletes an agent with the specified UUID and all related entries.
   *
   * @param {UUID} agentId - The UUID of the agent to be deleted.
   * @returns {Promise<boolean>} - A boolean indicating if the deletion was successful.
   */
  async deleteAgent(agentId: UUID): Promise<boolean> {
    logger.debug(`[DB] Starting deletion of agent with ID: ${agentId}`);

    return this.withDatabase(async () => {
      try {
        logger.debug(`[DB] Beginning database transaction for deleting agent: ${agentId}`);

        // Use a transaction with timeout
        const deletePromise = new Promise<boolean>((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            logger.error(`[DB] Transaction timeout reached for agent deletion: ${agentId}`);
            reject(new Error('Database transaction timeout'));
          }, 30000);

          db.transaction(async (tx) => {
            try {
              // Step 1: Find all entities belonging to this agent
              logger.debug(`[DB] Fetching entities for agent: ${agentId}`);
              const entities = await tx
                .select({ entityId: elizaEntityTable.id })
                .from(elizaEntityTable)
                .where(eq(elizaEntityTable.agentId, agentId));

              const entityIds = entities.map((e) => e.entityId);
              logger.debug(
                `[DB] Found ${entityIds.length} entities to delete for agent ${agentId}`
              );

              // Step 2: Find all rooms for this agent
              logger.debug(`[DB] Fetching rooms for agent: ${agentId}`);
              const rooms = await tx
                .select({ roomId: elizaRoomTable.id })
                .from(elizaRoomTable)
                .where(eq(elizaRoomTable.agentId, agentId));

              const roomIds = rooms.map((r) => r.roomId);
              logger.debug(`[DB] Found ${roomIds.length} rooms for agent ${agentId}`);

              // Delete logs first directly, addressing the foreign key constraint
              logger.debug(`[DB] Explicitly deleting ALL logs with matching entityIds and roomIds`);

              // Delete logs by entity IDs
              if (entityIds.length > 0) {
                logger.debug(`[DB] Deleting logs for ${entityIds.length} entities (first batch)`);
                // Break into smaller batches if there are many entities
                const BATCH_SIZE = 50;
                for (let i = 0; i < entityIds.length; i += BATCH_SIZE) {
                  const batch = entityIds.slice(i, i + BATCH_SIZE);
                  logger.debug(
                    `[DB] Processing entity logs batch ${i / BATCH_SIZE + 1} with ${batch.length} entities`
                  );
                  await tx.delete(elizaLogTable).where(inArray(elizaLogTable.entityId, batch));
                }
                logger.debug(`[DB] Entity logs deletion completed successfully`);
              }

              // Delete logs by room IDs
              if (roomIds.length > 0) {
                logger.debug(`[DB] Deleting logs for ${roomIds.length} rooms (first batch)`);
                // Break into smaller batches if there are many rooms
                const BATCH_SIZE = 50;
                for (let i = 0; i < roomIds.length; i += BATCH_SIZE) {
                  const batch = roomIds.slice(i, i + BATCH_SIZE);
                  logger.debug(
                    `[DB] Processing room logs batch ${i / BATCH_SIZE + 1} with ${batch.length} rooms`
                  );
                  await tx.delete(elizaLogTable).where(inArray(elizaLogTable.roomId, batch));
                }
                logger.debug(`[DB] Room logs deletion completed successfully`);
              }

              // Step 3: Find memories that belong to entities
              let memoryIds: UUID[] = [];
              if (entityIds.length > 0) {
                logger.debug(`[DB] Finding memories belonging to entities`);
                const memories = await tx
                  .select({ id: elizaMemoryTable.id })
                  .from(elizaMemoryTable)
                  .where(inArray(elizaMemoryTable.entityId, entityIds));

                memoryIds = memories.map((m) => m.id as UUID);
                logger.debug(`[DB] Found ${memoryIds.length} memories belonging to entities`);
              }

              // Step 4: Find memories that belong to the agent
              logger.debug(`[DB] Finding memories belonging to agent directly`);
              const agentMemories = await tx
                .select({ id: elizaMemoryTable.id })
                .from(elizaMemoryTable)
                .where(eq(elizaMemoryTable.agentId, agentId));

              memoryIds = [...memoryIds, ...agentMemories.map((m) => m.id as UUID)];
              logger.debug(`[DB] Found total of ${memoryIds.length} memories to delete`);

              // Step 5: Find memories that belong to the rooms
              if (roomIds.length > 0) {
                logger.debug(`[DB] Finding memories belonging to rooms`);
                const roomMemories = await tx
                  .select({ id: elizaMemoryTable.id })
                  .from(elizaMemoryTable)
                  .where(inArray(elizaMemoryTable.roomId, roomIds));

                memoryIds = [...memoryIds, ...roomMemories.map((m) => m.id as UUID)];
                logger.debug(`[DB] Updated total to ${memoryIds.length} memories to delete`);
              }

              // Step 6: Delete embeddings for memories
              if (memoryIds.length > 0) {
                logger.debug(`[DB] Deleting embeddings for ${memoryIds.length} memories`);
                // Delete in smaller batches if there are many memories
                const BATCH_SIZE = 100;
                for (let i = 0; i < memoryIds.length; i += BATCH_SIZE) {
                  const batch = memoryIds.slice(i, i + BATCH_SIZE);
                  await tx
                    .delete(elizaEmbeddingTable)
                    .where(inArray(elizaEmbeddingTable.memoryId, batch));
                }
                logger.debug(`[DB] Embeddings deleted successfully`);
              }

              // Step 7: Delete memories
              if (memoryIds.length > 0) {
                logger.debug(`[DB] Deleting ${memoryIds.length} memories`);
                // Delete in smaller batches if there are many memories
                const BATCH_SIZE = 100;
                for (let i = 0; i < memoryIds.length; i += BATCH_SIZE) {
                  const batch = memoryIds.slice(i, i + BATCH_SIZE);
                  await tx.delete(elizaMemoryTable).where(inArray(elizaMemoryTable.id, batch));
                }
                logger.debug(`[DB] Memories deleted successfully`);
              }

              // Step 8: Delete components for entities
              if (entityIds.length > 0) {
                logger.debug(`[DB] Deleting components for entities`);
                await tx
                  .delete(elizaComponentTable)
                  .where(inArray(elizaComponentTable.entityId, entityIds));
                logger.debug(`[DB] Components deleted successfully`);
              }

              // Step 9: Delete source entity references in components
              if (entityIds.length > 0) {
                logger.debug(`[DB] Deleting source entity references in components`);
                await tx
                  .delete(elizaComponentTable)
                  .where(inArray(elizaComponentTable.sourceEntityId, entityIds));
                logger.debug(`[DB] Source entity references deleted successfully`);
              }

              // Step 10: Delete participations for rooms
              if (roomIds.length > 0) {
                logger.debug(`[DB] Deleting participations for rooms`);
                await tx
                  .delete(elizaParticipantTable)
                  .where(inArray(elizaParticipantTable.roomId, roomIds));
                logger.debug(`[DB] Participations deleted for rooms`);
              }

              // Step 11: Delete agent-related participations
              logger.debug(`[DB] Deleting agent participations`);
              await tx
                .delete(elizaParticipantTable)
                .where(eq(elizaParticipantTable.agentId, agentId));
              logger.debug(`[DB] Agent participations deleted`);

              // Step 12: Delete rooms
              if (roomIds.length > 0) {
                logger.debug(`[DB] Deleting rooms`);
                await tx.delete(elizaRoomTable).where(inArray(elizaRoomTable.id, roomIds));
                logger.debug(`[DB] Rooms deleted successfully`);
              }

              // Step 13: Delete cache entries
              logger.debug(`[DB] Deleting cache entries`);
              await tx.delete(elizaCacheTable).where(eq(elizaCacheTable.agentId, agentId));
              logger.debug(`[DB] Cache entries deleted successfully`);

              // Step 14: Delete relationships
              logger.debug(`[DB] Deleting relationships`);
              // First delete where source entity is from this agent
              if (entityIds.length > 0) {
                await tx
                  .delete(elizaRelationshipTable)
                  .where(inArray(elizaRelationshipTable.sourceEntityId, entityIds));
                // Then delete where target entity is from this agent
                await tx
                  .delete(elizaRelationshipTable)
                  .where(inArray(elizaRelationshipTable.targetEntityId, entityIds));
              }
              // Finally, delete by agent ID
              await tx
                .delete(elizaRelationshipTable)
                .where(eq(elizaRelationshipTable.agentId, agentId));
              logger.debug(`[DB] Relationships deleted successfully`);

              // Step 15: Delete entities
              if (entityIds.length > 0) {
                logger.debug(`[DB] Deleting entities`);
                await tx.delete(elizaEntityTable).where(eq(elizaEntityTable.agentId, agentId));
                logger.debug(`[DB] Entities deleted successfully`);
              }

              // Step 16: Handle world references
              logger.debug(`[DB] Checking for world references`);
              const worlds = await tx
                .select({ id: elizaWorldTable.id })
                .from(elizaWorldTable)
                .where(eq(elizaWorldTable.agentId, agentId));

              if (worlds.length > 0) {
                const worldIds = worlds.map((w) => w.id);
                logger.debug(`[DB] Found ${worldIds.length} worlds to delete`);

                // Step 17: Delete worlds
                await tx.delete(elizaWorldTable).where(inArray(elizaWorldTable.id, worldIds));
                logger.debug(`[DB] Worlds deleted successfully`);
              } else {
                logger.debug(`[DB] No worlds found for this agent`);
              }

              // Step 18: Finally, delete the agent
              logger.debug(`[DB] Deleting agent ${agentId}`);
              await tx.delete(elizaAgentTable).where(eq(elizaAgentTable.id, agentId));
              logger.debug(`[DB] Agent deleted successfully`);

              resolve(true);
            } catch (error) {
              logger.error(`[DB] Error in transaction:`, error);
              reject(error);
            }
          }).catch((transactionError) => {
            clearTimeout(timeoutId);
            reject(transactionError);
          });
        });

        await deletePromise;
        logger.success(`[DB] Agent ${agentId} successfully deleted`);
        return true;
      } catch (error) {
        logger.error(`[DB] Error in database transaction for agent deletion ${agentId}:`, error);
        if (error instanceof Error) {
          logger.error(`[DB] Error name: ${error.name}, message: ${error.message}`);
          logger.error(`[DB] Error stack: ${error.stack}`);
        }
        throw error;
      }
    });
  }

  /**
   * Count all agents in the database
   * Used primarily for maintenance and cleanup operations
   */
  /**
   * Asynchronously counts the number of agents in the database.
   * @returns {Promise<number>} A Promise that resolves to the number of agents in the database.
   */
  async countAgents(): Promise<number> {
    return this.withDatabase(async () => {
      try {
        const result = await db.select({ count: count() }).from(elizaAgentTable);

        return result[0]?.count || 0;
      } catch (error) {
        logger.error('Error counting agents:', {
          error: error instanceof Error ? error.message : String(error),
        });
        return 0;
      }
    });
  }

  /**
   * Clean up the agents table by removing all agents
   * This is used during server startup to ensure no orphaned agents exist
   * from previous crashes or improper shutdowns
   */
  async cleanupAgents(): Promise<void> {
    return this.withDatabase(async () => {
      try {
        await db.delete(elizaAgentTable);
        logger.success('Successfully cleaned up agent table');
      } catch (error) {
        logger.error('Error cleaning up agent table:', {
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    });
  }

  /**
   * Asynchronously retrieves an entity and its components by entity ID.
   * @param {UUID} entityId - The unique identifier of the entity to retrieve.
   * @returns {Promise<Entity | null>} A Promise that resolves to the entity with its components if found, null otherwise.
   */
  async getEntityById(entityId: UUID): Promise<Entity | null> {
    return this.withDatabase(async () => {
      const result = await db
        .select({
          entity: elizaEntityTable,
          components: elizaComponentTable,
        })
        .from(elizaEntityTable)
        .leftJoin(elizaComponentTable, eq(elizaComponentTable.entityId, elizaEntityTable.id))
        .where(eq(elizaEntityTable.id, entityId))
        .limit(1);

      if (result.length === 0) return null;

      // Group components by entity
      const entity = result[0].entity;

      const components = result.map((r) => r.components).filter((c): c is Component => c !== null);

      return {
        ...entity,
        id: entity.id as UUID,
        agentId: entity.agentId as UUID,
        metadata: entity.metadata as { [key: string]: any },
        components,
      };
    });
  }

  /**
   * Asynchronously retrieves all entities for a given room, optionally including their components.
   * @param {UUID} roomId - The unique identifier of the room to get entities for
   * @param {boolean} [includeComponents] - Whether to include component data for each entity
   * @returns {Promise<Entity[]>} A Promise that resolves to an array of entities in the room
   */
  async getEntitiesForRoom(roomId: UUID, includeComponents?: boolean): Promise<Entity[]> {
    return this.withDatabase(async () => {
      const query = db
        .select({
          entity: elizaEntityTable,
          ...(includeComponents && { components: elizaComponentTable }),
        })
        .from(elizaParticipantTable)
        .leftJoin(
          elizaEntityTable,
          and(
            eq(elizaParticipantTable.entityId, elizaEntityTable.id),
            eq(elizaEntityTable.agentId, this.agentId)
          )
        );

      if (includeComponents) {
        query.leftJoin(elizaComponentTable, eq(elizaComponentTable.entityId, elizaEntityTable.id));
      }

      const result = await query.where(eq(elizaParticipantTable.roomId, roomId));

      // Group components by entity if includeComponents is true
      const entitiesByIdMap = new Map<UUID, Entity>();

      for (const row of result) {
        if (!row.entity) continue;

        const entityId = row.entity.id as UUID;
        if (!entitiesByIdMap.has(entityId)) {
          const entity: Entity = {
            ...row.entity,
            id: entityId,
            agentId: row.entity.agentId as UUID,
            metadata: row.entity.metadata as { [key: string]: any },
            components: includeComponents ? [] : undefined,
          };
          entitiesByIdMap.set(entityId, entity);
        }

        if (includeComponents && row.components) {
          const entity = entitiesByIdMap.get(entityId);
          if (entity) {
            if (!entity.components) {
              entity.components = [];
            }
            entity.components.push(row.components);
          }
        }
      }

      return Array.from(entitiesByIdMap.values());
    });
  }

  /**
   * Asynchronously creates a new entity in the database.
   * @param {Entity} entity - The entity object to be created.
   * @returns {Promise<Entity | null>} A Promise that resolves to the created entity object or null if creation failed.
   */
  async createEntity(entity: Entity): Promise<Entity | null> {
    return this.withDatabase(async () => {
      try {
        return await db.transaction(async (tx) => {
          // Insert the entity
          await tx.insert(elizaEntityTable).values(entity);

          // Immediately verify the entity was created by retrieving it within the same transaction
          const result = await tx
            .select()
            .from(elizaEntityTable)
            .where(
              and(
                eq(elizaEntityTable.id, entity.id as UUID),
                eq(elizaEntityTable.agentId, entity.agentId)
              )
            )
            .limit(1);

          if (result.length === 0) {
            throw new Error(`Entity ${entity.id} was not found after insertion`);
          }

          const createdEntity = result[0];

          logger.debug('Entity created and verified successfully:', {
            entityId: entity.id,
            agentId: entity.agentId,
          });

          return {
            id: createdEntity.id as UUID,
            agentId: createdEntity.agentId as UUID,
            names: createdEntity.names || [],
            metadata: createdEntity.metadata || {},
            createdAt: createdEntity.createdAt,
          } as Entity;
        });
      } catch (error) {
        logger.error('Error creating entity:', {
          error: error instanceof Error ? error.message : String(error),
          entityId: entity.id,
          name: entity.metadata?.name,
        });
        // trace the error
        logger.trace(error);
        return null;
      }
    });
  }

  /**
   * Asynchronously ensures an entity exists, creating it if it doesn't
   * @param entity The entity to ensure exists
   * @returns Promise resolving to Entity object if successful, null otherwise
   */
  protected async ensureEntityExists(entity: Entity): Promise<Entity | null> {
    if (!entity.id) {
      logger.error('Entity ID is required for ensureEntityExists');
      return null;
    }

    try {
      const existingEntity = await this.getEntityById(entity.id);

      if (!existingEntity) {
        return await this.createEntity(entity);
      }

      return existingEntity;
    } catch (error) {
      logger.error('Error ensuring entity exists:', {
        error: error instanceof Error ? error.message : String(error),
        entityId: entity.id,
      });
      return null;
    }
  }

  /**
   * Asynchronously updates an entity in the database.
   * @param {Entity} entity - The entity object to be updated.
   * @returns {Promise<void>} A Promise that resolves when the entity is updated.
   */
  async updateEntity(entity: Entity): Promise<void> {
    return this.withDatabase(async () => {
      await db
        .update(elizaEntityTable)
        .set(entity)
        .where(
          and(
            eq(elizaEntityTable.id, entity.id as UUID),
            eq(elizaEntityTable.agentId, entity.agentId)
          )
        );
    });
  }

  async getComponent(
    entityId: UUID,
    type: string,
    worldId?: UUID,
    sourceEntityId?: UUID
  ): Promise<Component | null> {
    return this.withDatabase(async () => {
      const conditions = [
        eq(elizaComponentTable.entityId, entityId),
        eq(elizaComponentTable.type, type),
      ];

      if (worldId) {
        conditions.push(eq(elizaComponentTable.worldId, worldId));
      }

      if (sourceEntityId) {
        conditions.push(eq(elizaComponentTable.sourceEntityId, sourceEntityId));
      }

      const result = await db
        .select()
        .from(elizaComponentTable)
        .where(and(...conditions));

      if (result.length === 0) return null;

      const component = result[0];

      return {
        ...component,
        id: component.id as UUID,
        entityId: component.entityId as UUID,
        agentId: component.agentId as UUID,
        roomId: component.roomId as UUID,
        worldId: (component.worldId ?? '') as UUID,
        sourceEntityId: (component.sourceEntityId ?? '') as UUID,
        data: component.data as { [key: string]: any },
      };
    });
  }

  /**
   * Asynchronously retrieves all components for a given entity, optionally filtered by world and source entity.
   * @param {UUID} entityId - The unique identifier of the entity to retrieve components for
   * @param {UUID} [worldId] - Optional world ID to filter components by
   * @param {UUID} [sourceEntityId] - Optional source entity ID to filter components by
   * @returns {Promise<Component[]>} A Promise that resolves to an array of components
   */
  async getComponents(entityId: UUID, worldId?: UUID, sourceEntityId?: UUID): Promise<Component[]> {
    return this.withDatabase(async () => {
      const conditions = [eq(elizaComponentTable.entityId, entityId)];

      if (worldId) {
        conditions.push(eq(elizaComponentTable.worldId, worldId));
      }

      if (sourceEntityId) {
        conditions.push(eq(elizaComponentTable.sourceEntityId, sourceEntityId));
      }

      const result = await db
        .select({
          id: elizaComponentTable.id,
          entityId: elizaComponentTable.entityId,
          type: elizaComponentTable.type,
          data: elizaComponentTable.data,
          worldId: elizaComponentTable.worldId,
          agentId: elizaComponentTable.agentId,
          roomId: elizaComponentTable.roomId,
          sourceEntityId: elizaComponentTable.sourceEntityId,
          createdAt: elizaComponentTable.createdAt,
        })
        .from(elizaComponentTable)
        .where(and(...conditions));

      if (result.length === 0) return [];

      const components = result.map((component) => ({
        ...component,
        id: component.id as UUID,
        entityId: component.entityId as UUID,
        agentId: component.agentId as UUID,
        roomId: component.roomId as UUID,
        worldId: (component.worldId ?? '') as UUID,
        sourceEntityId: (component.sourceEntityId ?? '') as UUID,
        data: component.data as { [key: string]: any },
      }));

      return components;
    });
  }

  /**
   * Asynchronously creates a new component in the database.
   * @param {Component} component - The component object to be created.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating the success of the operation.
   */
  async createComponent(component: Component): Promise<boolean> {
    return this.withDatabase(async () => {
      await db.insert(elizaComponentTable).values(component);
      return true;
    });
  }

  /**
   * Asynchronously updates an existing component in the database.
   * @param {Component} component - The component object to be updated.
   * @returns {Promise<void>} A Promise that resolves when the component is updated.
   */
  async updateComponent(component: Component): Promise<void> {
    return this.withDatabase(async () => {
      await db
        .update(elizaComponentTable)
        .set(component)
        .where(eq(elizaComponentTable.id, component.id));
    });
  }

  /**
   * Asynchronously deletes a component from the database.
   * @param {UUID} componentId - The unique identifier of the component to delete.
   * @returns {Promise<void>} A Promise that resolves when the component is deleted.
   */
  async deleteComponent(componentId: UUID): Promise<void> {
    return this.withDatabase(async () => {
      await db.delete(elizaComponentTable).where(eq(elizaComponentTable.id, componentId));
    });
  }

  /**
   * Asynchronously retrieves memories from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving memories.
   * @param {UUID} params.roomId - The ID of the room to retrieve memories for.
   * @param {number} [params.count] - The maximum number of memories to retrieve.
   * @param {boolean} [params.unique] - Whether to retrieve unique memories only.
   * @param {string} [params.tableName] - The name of the table to retrieve memories from.
   * @param {number} [params.start] - The start date to retrieve memories from.
   * @param {number} [params.end] - The end date to retrieve memories from.
   * @returns {Promise<Memory[]>} A Promise that resolves to an array of memories.
   */
  async getMemories(params: {
    entityId?: UUID;
    agentId?: UUID;
    count?: number;
    unique?: boolean;
    tableName: string;
    start?: number;
    end?: number;
    roomId?: UUID;
    worldId?: UUID;
  }): Promise<Memory[]> {
    const { entityId, agentId, roomId, worldId, tableName, count, unique, start, end } = params;

    if (!tableName) throw new Error('tableName is required');
    // Allow filtering by any combination now
    // if (!roomId && !entityId && !agentId && !worldId)
    //   throw new Error('roomId, entityId, agentId, or worldId is required');

    return this.withDatabase(async () => {
      const conditions = [eq(elizaMemoryTable.type, tableName)];

      if (start) {
        conditions.push(gte(elizaMemoryTable.createdAt, start));
      }

      if (entityId) {
        conditions.push(eq(elizaMemoryTable.entityId, entityId));
      }

      if (roomId) {
        conditions.push(eq(elizaMemoryTable.roomId, roomId));
      }

      // Add worldId condition
      if (worldId) {
        conditions.push(eq(elizaMemoryTable.worldId, worldId));
      }

      if (end) {
        conditions.push(lte(elizaMemoryTable.createdAt, end));
      }

      if (unique) {
        conditions.push(eq(elizaMemoryTable.unique, true));
      }

      if (agentId) {
        conditions.push(eq(elizaMemoryTable.agentId, agentId));
      }

      const query = db
        .select({
          memory: {
            id: elizaMemoryTable.id,
            type: elizaMemoryTable.type,
            createdAt: elizaMemoryTable.createdAt,
            content: elizaMemoryTable.content,
            entityId: elizaMemoryTable.entityId,
            agentId: elizaMemoryTable.agentId,
            roomId: elizaMemoryTable.roomId,
            unique: elizaMemoryTable.unique,
            metadata: elizaMemoryTable.metadata,
          },
          embedding: elizaEmbeddingTable[this.embeddingDimension],
        })
        .from(elizaMemoryTable)
        .leftJoin(elizaEmbeddingTable, eq(elizaEmbeddingTable.memoryId, elizaMemoryTable.id))
        .where(and(...conditions))
        .orderBy(desc(elizaMemoryTable.createdAt));

      const rows = params.count ? await query.limit(params.count) : await query;

      return rows.map((row) => ({
        id: row.memory.id as UUID,
        type: row.memory.type,
        createdAt: row.memory.createdAt,
        content:
          typeof row.memory.content === 'string'
            ? JSON.parse(row.memory.content)
            : row.memory.content,
        entityId: row.memory.entityId as UUID,
        agentId: row.memory.agentId as UUID,
        roomId: row.memory.roomId as UUID,
        unique: row.memory.unique,
        metadata: row.memory.metadata as MemoryMetadata,
        embedding: row.embedding ? Array.from(row.embedding) : undefined,
      }));
    });
  }

  /**
   * Asynchronously retrieves memories from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving memories.
   * @param {UUID[]} params.roomIds - The IDs of the rooms to retrieve memories for.
   * @param {string} params.tableName - The name of the table to retrieve memories from.
   * @param {number} [params.limit] - The maximum number of memories to retrieve.
   * @returns {Promise<Memory[]>} A Promise that resolves to an array of memories.
   */
  async getMemoriesByRoomIds(params: {
    roomIds: UUID[];
    tableName: string;
    limit?: number;
  }): Promise<Memory[]> {
    return this.withDatabase(async () => {
      if (params.roomIds.length === 0) return [];

      const conditions = [
        eq(elizaMemoryTable.type, params.tableName),
        inArray(elizaMemoryTable.roomId, params.roomIds),
      ];

      conditions.push(eq(elizaMemoryTable.agentId, this.agentId));

      const query = db
        .select({
          id: elizaMemoryTable.id,
          type: elizaMemoryTable.type,
          createdAt: elizaMemoryTable.createdAt,
          content: elizaMemoryTable.content,
          entityId: elizaMemoryTable.entityId,
          agentId: elizaMemoryTable.agentId,
          roomId: elizaMemoryTable.roomId,
          unique: elizaMemoryTable.unique,
          metadata: elizaMemoryTable.metadata,
        })
        .from(elizaMemoryTable)
        .where(and(...conditions))
        .orderBy(desc(elizaMemoryTable.createdAt));

      const rows = params.limit ? await query.limit(params.limit) : await query;

      return rows.map((row) => ({
        id: row.id as UUID,
        createdAt: row.createdAt,
        content: typeof row.content === 'string' ? JSON.parse(row.content) : row.content,
        entityId: row.entityId as UUID,
        agentId: row.agentId as UUID,
        roomId: row.roomId as UUID,
        unique: row.unique,
        metadata: row.metadata,
      })) as Memory[];
    });
  }

  /**
   * Asynchronously retrieves a memory by its unique identifier.
   * @param {UUID} id - The unique identifier of the memory to retrieve.
   * @returns {Promise<Memory | null>} A Promise that resolves to the memory if found, null otherwise.
   */
  async getMemoryById(id: UUID): Promise<Memory | null> {
    return this.withDatabase(async () => {
      const result = await db
        .select({
          memory: elizaMemoryTable,
          embedding: elizaEmbeddingTable[this.embeddingDimension],
        })
        .from(elizaMemoryTable)
        .leftJoin(elizaEmbeddingTable, eq(elizaMemoryTable.id, elizaEmbeddingTable.memoryId))
        .where(eq(elizaMemoryTable.id, id))
        .limit(1);

      if (result.length === 0) return null;

      const row = result[0];
      return {
        id: row.memory.id as UUID,
        createdAt: row.memory.createdAt,
        content:
          typeof row.memory.content === 'string'
            ? JSON.parse(row.memory.content)
            : row.memory.content,
        entityId: row.memory.entityId as UUID,
        agentId: row.memory.agentId as UUID,
        roomId: row.memory.roomId as UUID,
        unique: row.memory.unique,
        metadata: row.memory.metadata as MemoryMetadata,
        embedding: row.embedding ?? undefined,
      };
    });
  }

  /**
   * Asynchronously retrieves memories from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving memories.
   * @param {UUID[]} params.memoryIds - The IDs of the memories to retrieve.
   * @param {string} [params.tableName] - The name of the table to retrieve memories from.
   * @returns {Promise<Memory[]>} A Promise that resolves to an array of memories.
   */
  async getMemoriesByIds(memoryIds: UUID[], tableName?: string): Promise<Memory[]> {
    return this.withDatabase(async () => {
      if (memoryIds.length === 0) return [];

      const conditions = [inArray(elizaMemoryTable.id, memoryIds)];

      if (tableName) {
        conditions.push(eq(elizaMemoryTable.type, tableName));
      }

      const rows = await db
        .select({
          memory: elizaMemoryTable,
          embedding: elizaEmbeddingTable[this.embeddingDimension],
        })
        .from(elizaMemoryTable)
        .leftJoin(elizaEmbeddingTable, eq(elizaEmbeddingTable.memoryId, elizaMemoryTable.id))
        .where(and(...conditions))
        .orderBy(desc(elizaMemoryTable.createdAt));

      return rows.map((row) => ({
        id: row.memory.id as UUID,
        createdAt: row.memory.createdAt,
        content:
          typeof row.memory.content === 'string'
            ? JSON.parse(row.memory.content)
            : row.memory.content,
        entityId: row.memory.entityId as UUID,
        agentId: row.memory.agentId as UUID,
        roomId: row.memory.roomId as UUID,
        unique: row.memory.unique,
        metadata: row.memory.metadata as MemoryMetadata,
        embedding: row.embedding ?? undefined,
      }));
    });
  }

  /**
   * Asynchronously retrieves cached embeddings from the database based on the provided parameters.
   * @param {Object} opts - The parameters for retrieving cached embeddings.
   * @param {string} opts.query_table_name - The name of the table to retrieve embeddings from.
   * @param {number} opts.query_threshold - The threshold for the levenshtein distance.
   * @param {string} opts.query_input - The input string to search for.
   * @param {string} opts.query_field_name - The name of the field to retrieve embeddings from.
   * @param {string} opts.query_field_sub_name - The name of the sub-field to retrieve embeddings from.
   * @param {number} opts.query_match_count - The maximum number of matches to retrieve.
   * @returns {Promise<{ embedding: number[]; levenshtein_score: number }[]>} A Promise that resolves to an array of cached embeddings.
   */
  async getCachedEmbeddings(opts: {
    query_table_name: string;
    query_threshold: number;
    query_input: string;
    query_field_name: string;
    query_field_sub_name: string;
    query_match_count: number;
  }): Promise<{ embedding: number[]; levenshtein_score: number }[]> {
    return this.withDatabase(async () => {
      try {
        const results = await db.execute<{
          embedding: number[];
          levenshtein_score: number;
        }>(sql`
                    WITH content_text AS (
                        SELECT
                            m.id,
                            COALESCE(
                                m.content->>${opts.query_field_sub_name},
                                ''
                            ) as content_text
                        FROM memories m
                        WHERE m.type = ${opts.query_table_name}
                            AND m.content->>${opts.query_field_sub_name} IS NOT NULL
                    ),
                    embedded_text AS (
                        SELECT
                            ct.content_text,
                            COALESCE(
                                e.dim_384,
                                e.dim_512,
                                e.dim_768,
                                e.dim_1024,
                                e.dim_1536,
                                e.dim_3072
                            ) as embedding
                        FROM content_text ct
                        LEFT JOIN embeddings e ON e.memory_id = ct.id
                        WHERE e.memory_id IS NOT NULL
                    )
                    SELECT
                        embedding,
                        levenshtein(${opts.query_input}, content_text) as levenshtein_score
                    FROM embedded_text
                    WHERE levenshtein(${opts.query_input}, content_text) <= ${opts.query_threshold}
                    ORDER BY levenshtein_score
                    LIMIT ${opts.query_match_count}
                `);

        const actualRows = 'rows' in results ? results.rows : results;
        return actualRows
          .map((row) => ({
            embedding: Array.isArray(row.embedding)
              ? row.embedding
              : typeof row.embedding === 'string'
                ? JSON.parse(row.embedding)
                : [],
            levenshtein_score: Number(row.levenshtein_score),
          }))
          .filter((row: any) => Array.isArray(row.embedding));
      } catch (error) {
        logger.error('Error in getCachedEmbeddings:', {
          error: error instanceof Error ? error.message : String(error),
          tableName: opts.query_table_name,
          fieldName: opts.query_field_name,
        });
        if (
          error instanceof Error &&
          error.message === 'levenshtein argument exceeds maximum length of 255 characters'
        ) {
          return [];
        }
        throw error;
      }
    });
  }

  /**
   * Asynchronously logs an event in the database.
   * @param {Object} params - The parameters for logging an event.
   * @param {Object} params.body - The body of the event to log.
   * @param {UUID} params.entityId - The ID of the entity associated with the event.
   * @param {UUID} params.roomId - The ID of the room associated with the event.
   * @param {string} params.type - The type of the event to log.
   * @returns {Promise<void>} A Promise that resolves when the event is logged.
   */
  async log(params: {
    body: { [key: string]: unknown };
    entityId: UUID;
    roomId: UUID;
    type: string;
  }): Promise<void> {
    return this.withDatabase(async () => {
      try {
        // Sanitize JSON body to prevent Unicode escape sequence errors
        const sanitizedBody = this.sanitizeJsonObject(params.body);

        // Serialize to JSON string first for an additional layer of protection
        // This ensures any problematic characters are properly escaped during JSON serialization
        const jsonString = JSON.stringify(sanitizedBody);

        await db.transaction(async (tx) => {
          await tx.insert(elizaLogTable).values({
            body: sql`${jsonString}::jsonb`,
            entityId: params.entityId,
            roomId: params.roomId,
            type: params.type,
          });
        });
      } catch (error) {
        logger.error('Failed to create log entry:', {
          error: error instanceof Error ? error.message : String(error),
          type: params.type,
          roomId: params.roomId,
          entityId: params.entityId,
        });
        throw error;
      }
    });
  }

  /**
   * Sanitizes a JSON object by replacing problematic Unicode escape sequences
   * that could cause errors during JSON serialization/storage
   *
   * @param value - The value to sanitize
   * @returns The sanitized value
   */
  private sanitizeJsonObject(value: unknown): unknown {
    if (value === null || value === undefined) {
      return value;
    }

    if (typeof value === 'string') {
      // Handle multiple cases that can cause PostgreSQL/PgLite JSON parsing errors:
      // 1. Remove null bytes (U+0000) which are not allowed in PostgreSQL text fields
      // 2. Escape single backslashes that might be interpreted as escape sequences
      // 3. Fix broken Unicode escape sequences (\u not followed by 4 hex digits)
      return value
        .replace(/\u0000/g, '') // Remove null bytes
        .replace(/\\(?!["\\/bfnrtu])/g, '\\\\') // Escape single backslashes not part of valid escape sequences
        .replace(/\\u(?![0-9a-fA-F]{4})/g, '\\\\u'); // Fix malformed Unicode escape sequences
    }

    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        return value.map((item) => this.sanitizeJsonObject(item));
      } else {
        const result: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(value)) {
          // Also sanitize object keys
          const sanitizedKey =
            typeof key === 'string'
              ? key.replace(/\u0000/g, '').replace(/\\u(?![0-9a-fA-F]{4})/g, '\\\\u')
              : key;
          result[sanitizedKey] = this.sanitizeJsonObject(val);
        }
        return result;
      }
    }

    return value;
  }

  /**
   * Asynchronously retrieves logs from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving logs.
   * @param {UUID} params.entityId - The ID of the entity associated with the logs.
   * @param {UUID} [params.roomId] - The ID of the room associated with the logs.
   * @param {string} [params.type] - The type of the logs to retrieve.
   * @param {number} [params.count] - The maximum number of logs to retrieve.
   * @param {number} [params.offset] - The offset to retrieve logs from.
   * @returns {Promise<Log[]>} A Promise that resolves to an array of logs.
   */
  async getLogs(params: {
    entityId: UUID;
    roomId?: UUID;
    type?: string;
    count?: number;
    offset?: number;
  }): Promise<Log[]> {
    const { entityId, roomId, type, count, offset } = params;
    return this.withDatabase(async () => {
      const result = await db
        .select()
        .from(elizaLogTable)
        .where(
          and(
            eq(elizaLogTable.entityId, entityId),
            roomId ? eq(elizaLogTable.roomId, roomId) : undefined,
            type ? eq(elizaLogTable.type, type) : undefined
          )
        )
        .orderBy(desc(elizaLogTable.createdAt))
        .limit(count ?? 10)
        .offset(offset ?? 0);

      const logs = result.map((log) => ({
        ...log,
        id: log.id as UUID,
        entityId: log.entityId as UUID,
        roomId: log.roomId as UUID,
        body: log.body as { [key: string]: unknown },
        createdAt: new Date(log.createdAt),
      }));

      if (logs.length === 0) return [];

      return logs;
    });
  }

  /**
   * Asynchronously deletes a log from the database based on the provided parameters.
   * @param {UUID} logId - The ID of the log to delete.
   * @returns {Promise<void>} A Promise that resolves when the log is deleted.
   */
  async deleteLog(logId: UUID): Promise<void> {
    return this.withDatabase(async () => {
      await db.delete(elizaLogTable).where(eq(elizaLogTable.id, logId));
    });
  }

  /**
   * Asynchronously searches for memories in the database based on the provided parameters.
   * @param {Object} params - The parameters for searching for memories.
   * @param {string} params.tableName - The name of the table to search for memories in.
   * @param {number[]} params.embedding - The embedding to search for.
   * @param {number} [params.match_threshold] - The threshold for the cosine distance.
   * @param {number} [params.count] - The maximum number of memories to retrieve.
   * @param {boolean} [params.unique] - Whether to retrieve unique memories only.
   * @param {string} [params.query] - Optional query string for potential reranking.
   * @param {UUID} [params.roomId] - Optional room ID to filter by.
   * @param {UUID} [params.worldId] - Optional world ID to filter by.
   * @param {UUID} [params.entityId] - Optional entity ID to filter by.
   * @returns {Promise<Memory[]>} A Promise that resolves to an array of memories.
   */
  async searchMemories(params: {
    tableName: string;
    embedding: number[];
    match_threshold?: number;
    count?: number;
    unique?: boolean;
    query?: string;
    roomId?: UUID;
    worldId?: UUID;
    entityId?: UUID;
  }): Promise<Memory[]> {
    return await this.searchMemoriesByEmbedding(params.embedding, {
      match_threshold: params.match_threshold,
      count: params.count,
      // Pass direct scope fields down
      roomId: params.roomId,
      worldId: params.worldId,
      entityId: params.entityId,
      unique: params.unique,
      tableName: params.tableName,
    });
  }

  /**
   * Asynchronously searches for memories in the database based on the provided parameters.
   * @param {number[]} embedding - The embedding to search for.
   * @param {Object} params - The parameters for searching for memories.
   * @param {number} [params.match_threshold] - The threshold for the cosine distance.
   * @param {number} [params.count] - The maximum number of memories to retrieve.
   * @param {UUID} [params.roomId] - Optional room ID to filter by.
   * @param {UUID} [params.worldId] - Optional world ID to filter by.
   * @param {UUID} [params.entityId] - Optional entity ID to filter by.
   * @param {boolean} [params.unique] - Whether to retrieve unique memories only.
   * @param {string} [params.tableName] - The name of the table to search for memories in.
   * @returns {Promise<Memory[]>} A Promise that resolves to an array of memories.
   */
  async searchMemoriesByEmbedding(
    embedding: number[],
    params: {
      match_threshold?: number;
      count?: number;
      roomId?: UUID;
      worldId?: UUID;
      entityId?: UUID;
      unique?: boolean;
      tableName: string;
    }
  ): Promise<Memory[]> {
    return this.withDatabase(async () => {
      const cleanVector = embedding.map((n) => (Number.isFinite(n) ? Number(n.toFixed(6)) : 0));

      const similarity = sql<number>`1 - (${cosineDistance(
        elizaEmbeddingTable[this.embeddingDimension],
        cleanVector
      )})`;

      const conditions = [eq(elizaMemoryTable.type, params.tableName)];

      if (params.unique) {
        conditions.push(eq(elizaMemoryTable.unique, true));
      }

      conditions.push(eq(elizaMemoryTable.agentId, this.agentId));

      // Add filters based on direct params
      if (params.roomId) {
        conditions.push(eq(elizaMemoryTable.roomId, params.roomId));
      }
      if (params.worldId) {
        conditions.push(eq(elizaMemoryTable.worldId, params.worldId));
      }
      if (params.entityId) {
        conditions.push(eq(elizaMemoryTable.entityId, params.entityId));
      }

      if (params.match_threshold) {
        conditions.push(gte(similarity, params.match_threshold));
      }

      const results = await db
        .select({
          memory: elizaMemoryTable,
          similarity,
          embedding: elizaEmbeddingTable[this.embeddingDimension],
        })
        .from(elizaEmbeddingTable)
        .innerJoin(elizaMemoryTable, eq(elizaMemoryTable.id, elizaEmbeddingTable.memoryId))
        .where(and(...conditions))
        .orderBy(desc(similarity))
        .limit(params.count ?? 10);

      return results.map((row) => ({
        id: row.memory.id as UUID,
        type: row.memory.type,
        createdAt: row.memory.createdAt,
        content:
          typeof row.memory.content === 'string'
            ? JSON.parse(row.memory.content)
            : row.memory.content,
        entityId: row.memory.entityId as UUID,
        agentId: row.memory.agentId as UUID,
        roomId: row.memory.roomId as UUID,
        worldId: row.memory.worldId as UUID | undefined, // Include worldId
        unique: row.memory.unique,
        metadata: row.memory.metadata as MemoryMetadata,
        embedding: row.embedding ?? undefined,
        similarity: row.similarity,
      }));
    });
  }

  /**
   * Asynchronously creates a new memory in the database.
   * @param {Memory & { metadata?: MemoryMetadata }} memory - The memory object to create.
   * @param {string} tableName - The name of the table to create the memory in.
   * @returns {Promise<UUID>} A Promise that resolves to the ID of the created memory.
   */
  async createMemory(
    memory: Memory & { metadata?: MemoryMetadata },
    tableName: string
  ): Promise<UUID> {
    logger.debug('DrizzleAdapter createMemory:', {
      memoryId: memory.id,
      embeddingLength: memory.embedding?.length,
      contentLength:
        typeof memory.content === 'object' && memory.content?.text
          ? memory.content.text.length
          : typeof memory.content === 'string'
            ? memory.content.length
            : 'unknown',
    });

    const memoryId = memory.id ?? (v4() as UUID);

    const existing = await this.getMemoryById(memoryId);
    if (existing) {
      logger.debug('Memory already exists, skipping creation:', {
        memoryId,
      });
      return memoryId;
    }

    // Verify that the entity exists before trying to create the memory
    if (memory.entityId) {
      const entityExists = await this.verifyEntityExistsGlobally(memory.entityId);
      if (!entityExists) {
        // Entity doesn't exist, try to create a placeholder entity
        logger.warn(
          `Entity ${memory.entityId} doesn't exist for memory ${memoryId}. Creating placeholder.`
        );
        try {
          const createdEntity = await this.createEntity({
            id: memory.entityId,
            names: ['Unknown'],
            metadata: { auto_created: true, source: 'memory_handler' },
            agentId: this.agentId,
            createdAt: Date.now(),
          });

          if (createdEntity) {
            logger.debug(`Created placeholder entity ${memory.entityId} for memory ${memoryId}`);
          } else {
            throw new Error('Entity creation returned null');
          }
        } catch (error) {
          logger.error(`Failed to create placeholder entity for memory:`, {
            error: error instanceof Error ? error.message : String(error),
            entityId: memory.entityId,
            memoryId,
          });
          // If entity creation fails, use the agent ID as the entity ID
          memory.entityId = this.agentId;
        }
      }
    }

    let isUnique = true;
    if (memory.embedding && Array.isArray(memory.embedding)) {
      const similarMemories = await this.searchMemoriesByEmbedding(memory.embedding, {
        tableName,
        // Use the scope fields from the memory object for similarity check
        roomId: memory.roomId,
        worldId: memory.worldId,
        entityId: memory.entityId,
        match_threshold: 0.95,
        count: 1,
      });
      isUnique = similarMemories.length === 0;
    }

    // Process content to ensure it's properly formatted
    let contentToInsert: Record<string, any>;

    try {
      // Handle different content types
      if (!memory.content) {
        // If content is null/undefined, create an empty object
        contentToInsert = { text: '' };
      } else if (typeof memory.content === 'string') {
        // If it's a string, try to parse it as JSON, otherwise treat it as text
        try {
          contentToInsert = JSON.parse(memory.content);
        } catch (e) {
          contentToInsert = { text: memory.content };
        }
      } else if (typeof memory.content === 'object') {
        // If it's already an object, use it directly
        contentToInsert = { ...memory.content };

        // Ensure text is a string
        if (contentToInsert.text !== undefined && typeof contentToInsert.text !== 'string') {
          contentToInsert.text = String(contentToInsert.text);
        }
      } else {
        // For any other type, convert to string and wrap in an object
        contentToInsert = { text: String(memory.content) };
      }

      // Sanitize the content object - remove any properties that might cause issues
      for (const key in contentToInsert) {
        // Handle nested objects that might need serialization
        if (typeof contentToInsert[key] === 'object' && contentToInsert[key] !== null) {
          try {
            contentToInsert[key] = JSON.stringify(contentToInsert[key]);
          } catch (e) {
            // If serialization fails, use a placeholder
            contentToInsert[key] = `[Complex object: ${typeof contentToInsert[key]}]`;
          }
        }
      }
    } catch (error) {
      logger.error('Error processing memory content', {
        error: error instanceof Error ? error.message : String(error),
        contentType: typeof memory.content,
        memoryId: memoryId,
      });
      // Default to empty object if all processing fails
      contentToInsert = { text: '' };
    }

    try {
      await db.transaction(async (tx) => {
        // Safely convert to a string then to jsonb, this prevents the type error
        const contentStr = JSON.stringify(contentToInsert);
        const metadataStr = JSON.stringify(memory.metadata || {});

        await tx.insert(elizaMemoryTable).values([
          {
            id: memoryId,
            type: tableName,
            content: sql`${contentStr}::jsonb`,
            metadata: sql`${metadataStr}::jsonb`,
            entityId: memory.entityId,
            roomId: memory.roomId,
            worldId: memory.worldId, // Include worldId
            agentId: this.agentId,
            unique: memory.unique ?? isUnique,
            createdAt: memory.createdAt || Date.now(), // Fix: Ensure valid timestamp
          },
        ]);

        if (memory.embedding && Array.isArray(memory.embedding)) {
          const embeddingValues: Record<string, unknown> = {
            id: v4(),
            memoryId: memoryId,
            createdAt: memory.createdAt || Date.now(), // Fix: Ensure valid timestamp
          };

          const cleanVector = memory.embedding.map((n) =>
            Number.isFinite(n) ? Number(n.toFixed(6)) : 0
          );

          embeddingValues[this.embeddingDimension] = cleanVector;

          await tx.insert(elizaEmbeddingTable).values([embeddingValues]);
        }
      });
    } catch (error) {
      logger.error('Error creating memory in database', {
        error: error instanceof Error ? error.message : String(error),
        memoryId,
        contentType: typeof contentToInsert,
      });

      // If it fails due to foreign key constraints, try with the agent ID as entity ID
      if (error instanceof Error && error.message?.includes('foreign key constraint')) {
        logger.warn(`Attempting to save memory with agent as entity instead`, {
          originalEntityId: memory.entityId,
          newEntityId: this.agentId,
          memoryId,
        });

        try {
          // Create the memory with the agent as the entity instead
          await db.transaction(async (tx) => {
            const contentStr = JSON.stringify(contentToInsert);
            const metadataStr = JSON.stringify({
              ...memory.metadata,
              original_entity_id: memory.entityId, // Store original entity ID in metadata
            });

            await tx.insert(elizaMemoryTable).values([
              {
                id: memoryId,
                type: tableName,
                content: sql`${contentStr}::jsonb`,
                metadata: sql`${metadataStr}::jsonb`,
                entityId: this.agentId, // Use agent ID instead
                roomId: memory.roomId,
                worldId: memory.worldId,
                agentId: this.agentId,
                unique: memory.unique ?? isUnique,
                createdAt: memory.createdAt || Date.now(), // Fix: Ensure valid timestamp
              },
            ]);

            if (memory.embedding && Array.isArray(memory.embedding)) {
              const embeddingValues: Record<string, unknown> = {
                id: v4(),
                memoryId: memoryId,
                createdAt: memory.createdAt || Date.now(), // Fix: Ensure valid timestamp
              };

              const cleanVector = memory.embedding.map((n) =>
                Number.isFinite(n) ? Number(n.toFixed(6)) : 0
              );

              embeddingValues[this.embeddingDimension] = cleanVector;

              await tx.insert(elizaEmbeddingTable).values([embeddingValues]);
            }
          });

          logger.debug(`Successfully saved memory ${memoryId} with agent ID as entity`);
          return memoryId;
        } catch (fallbackError) {
          logger.error('Fallback memory creation also failed', {
            error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
          });
        }
      }

      // If we still failed, just return the ID anyway to let the system continue
      return memoryId;
    }

    return memoryId;
  }

  /**
   * Updates an existing memory in the database.
   * @param memory The memory object with updated content and optional embedding
   * @returns Promise resolving to boolean indicating success
   */
  async updateMemory(
    memory: Partial<Memory> & { id: UUID; metadata?: MemoryMetadata }
  ): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        logger.debug('Updating memory:', {
          memoryId: memory.id,
          hasEmbedding: !!memory.embedding,
        });

        await db.transaction(async (tx) => {
          // Update memory content if provided
          if (memory.content) {
            const contentToUpdate =
              typeof memory.content === 'string' ? JSON.parse(memory.content) : memory.content;

            await tx
              .update(elizaMemoryTable)
              .set({
                content: sql`${contentToUpdate}::jsonb`,
                ...(memory.metadata && { metadata: sql`${memory.metadata}::jsonb` }),
              })
              .where(eq(elizaMemoryTable.id, memory.id));
          } else if (memory.metadata) {
            // Update only metadata if content is not provided
            await tx
              .update(elizaMemoryTable)
              .set({
                metadata: sql`${memory.metadata}::jsonb`,
              })
              .where(eq(elizaMemoryTable.id, memory.id));
          }

          // Update embedding if provided
          if (memory.embedding && Array.isArray(memory.embedding)) {
            const cleanVector = memory.embedding.map((n) =>
              Number.isFinite(n) ? Number(n.toFixed(6)) : 0
            );

            // Check if embedding exists
            const existingEmbedding = await tx
              .select({ id: elizaEmbeddingTable.id })
              .from(elizaEmbeddingTable)
              .where(eq(elizaEmbeddingTable.memoryId, memory.id))
              .limit(1);

            if (existingEmbedding.length > 0) {
              // Update existing embedding
              const updateValues: Record<string, unknown> = {};
              updateValues[this.embeddingDimension] = cleanVector;

              await tx
                .update(elizaEmbeddingTable)
                .set(updateValues)
                .where(eq(elizaEmbeddingTable.memoryId, memory.id));
            } else {
              // Create new embedding
              const embeddingValues: Record<string, unknown> = {
                id: v4(),
                memoryId: memory.id,
                createdAt: Date.now(),
              };
              embeddingValues[this.embeddingDimension] = cleanVector;

              await tx.insert(elizaEmbeddingTable).values([embeddingValues]);
            }
          }
        });

        logger.debug('Memory updated successfully:', {
          memoryId: memory.id,
        });
        return true;
      } catch (error) {
        logger.error('Error updating memory:', {
          error: error instanceof Error ? error.message : String(error),
          memoryId: memory.id,
        });
        return false;
      }
    });
  }

  /**
   * Asynchronously deletes a memory from the database based on the provided parameters.
   * @param {UUID} memoryId - The ID of the memory to delete.
   * @returns {Promise<void>} A Promise that resolves when the memory is deleted.
   */
  async deleteMemory(memoryId: UUID): Promise<void> {
    return this.withDatabase(async () => {
      await db.transaction(async (tx) => {
        // See if there are any fragments that we need to delete
        await this.deleteMemoryFragments(tx, memoryId);

        // Then delete the embedding for the main memory
        await tx.delete(elizaEmbeddingTable).where(eq(elizaEmbeddingTable.memoryId, memoryId));

        // Finally delete the memory itself
        await tx.delete(elizaMemoryTable).where(eq(elizaMemoryTable.id, memoryId));
      });

      logger.debug('Memory and related fragments removed successfully:', {
        memoryId,
      });
    });
  }

  /**
   * Deletes all memory fragments that reference a specific document memory
   * @param tx The database transaction
   * @param documentId The UUID of the document memory whose fragments should be deleted
   * @private
   */
  private async deleteMemoryFragments(tx: any, documentId: UUID): Promise<void> {
    const fragmentsToDelete = await this.getMemoryFragments(tx, documentId);

    if (fragmentsToDelete.length > 0) {
      const fragmentIds = fragmentsToDelete.map((f) => f.id) as UUID[];

      // Delete embeddings for fragments
      await tx
        .delete(elizaEmbeddingTable)
        .where(inArray(elizaEmbeddingTable.memoryId, fragmentIds));

      // Delete the fragments
      await tx.delete(elizaMemoryTable).where(inArray(elizaMemoryTable.id, fragmentIds));

      logger.debug('Deleted related fragments:', {
        documentId,
        fragmentCount: fragmentsToDelete.length,
      });
    }
  }

  /**
   * Retrieves all memory fragments that reference a specific document memory
   * @param tx The database transaction
   * @param documentId The UUID of the document memory whose fragments should be retrieved
   * @returns An array of memory fragments
   * @private
   */
  private async getMemoryFragments(tx: any, documentId: UUID): Promise<{ id: UUID }[]> {
    const fragments = await tx
      .select({ id: elizaMemoryTable.id })
      .from(elizaMemoryTable)
      .where(
        and(
          eq(elizaMemoryTable.agentId, this.agentId),
          sql`${elizaMemoryTable.metadata}->>'documentId' = ${documentId}`
        )
      );

    return fragments.map((f) => ({ id: f.id as UUID }));
  }

  /**
   * Asynchronously deletes all memories from the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to delete memories from.
   * @param {string} tableName - The name of the table to delete memories from.
   * @returns {Promise<void>} A Promise that resolves when the memories are deleted.
   */
  async deleteAllMemories(roomId: UUID, tableName: string): Promise<void> {
    return this.withDatabase(async () => {
      await db.transaction(async (tx) => {
        // 1) fetch all memory IDs for this room + table
        const rows = await tx
          .select({ id: elizaMemoryTable.id })
          .from(elizaMemoryTable)
          .where(and(eq(elizaMemoryTable.roomId, roomId), eq(elizaMemoryTable.type, tableName)));

        const ids = rows.map((r) => r.id);
        logger.debug('[deleteAllMemories] memory IDs to delete:', { roomId, tableName, ids });

        if (ids.length === 0) {
          return;
        }

        // 2) delete any fragments for "document" memories & their embeddings
        await Promise.all(
          ids.map(async (memoryId) => {
            await this.deleteMemoryFragments(tx, memoryId as UUID);
            await tx.delete(elizaEmbeddingTable).where(eq(elizaEmbeddingTable.memoryId, memoryId));
          })
        );

        // 3) delete the memories themselves
        await tx
          .delete(elizaMemoryTable)
          .where(and(eq(elizaMemoryTable.roomId, roomId), eq(elizaMemoryTable.type, tableName)));
      });

      logger.debug('All memories removed successfully:', { roomId, tableName });
    });
  }

  /**
   * Asynchronously counts the number of memories in the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to count memories in.
   * @param {boolean} [unique] - Whether to count unique memories only.
   * @param {string} [tableName] - The name of the table to count memories in.
   * @returns {Promise<number>} A Promise that resolves to the number of memories.
   */
  async countMemories(roomId: UUID, unique = true, tableName = ''): Promise<number> {
    if (!tableName) throw new Error('tableName is required');

    return this.withDatabase(async () => {
      const conditions = [
        eq(elizaMemoryTable.roomId, roomId),
        eq(elizaMemoryTable.type, tableName),
      ];

      if (unique) {
        conditions.push(eq(elizaMemoryTable.unique, true));
      }

      const result = await db
        .select({ count: sql<number>`count(*)` })
        .from(elizaMemoryTable)
        .where(and(...conditions));

      return Number(result[0]?.count ?? 0);
    });
  }

  /**
   * Asynchronously retrieves a room from the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to retrieve.
   * @returns {Promise<Room | null>} A Promise that resolves to the room if found, null otherwise.
   */
  async getRoom(roomId: UUID): Promise<Room | null> {
    return this.withDatabase(async () => {
      const result = await db
        .select({
          id: elizaRoomTable.id,
          name: elizaRoomTable.name, // Added name
          channelId: elizaRoomTable.channelId,
          agentId: elizaRoomTable.agentId,
          serverId: elizaRoomTable.serverId,
          worldId: elizaRoomTable.worldId,
          type: elizaRoomTable.type,
          source: elizaRoomTable.source,
          metadata: elizaRoomTable.metadata, // Added metadata
        })
        .from(elizaRoomTable)
        .where(and(eq(elizaRoomTable.id, roomId), eq(elizaRoomTable.agentId, this.agentId)))
        .limit(1);
      if (result.length === 0) return null;

      const room = result[0];
      return {
        ...room,
        id: room.id as UUID,
        name: room.name ?? undefined, // Corrected to handle null
        agentId: room.agentId as UUID,
        serverId: room.serverId as UUID,
        worldId: room.worldId as UUID,
        channelId: room.channelId as UUID,
        type: room.type as ChannelType,
        metadata: room.metadata as RoomMetadata, // Added metadata
      };
    });
  }

  /**
   * Asynchronously retrieves all rooms from the database based on the provided parameters.
   * @param {UUID} worldId - The ID of the world to retrieve rooms from.
   * @returns {Promise<Room[]>} A Promise that resolves to an array of rooms.
   */
  async getRooms(worldId: UUID): Promise<Room[]> {
    return this.withDatabase(async () => {
      const result = await db
        .select()
        .from(elizaRoomTable)
        .where(eq(elizaRoomTable.worldId, worldId));
      const rooms = result.map((room) => ({
        ...room,
        id: room.id as UUID,
        name: room.name ?? undefined,
        agentId: room.agentId as UUID,
        serverId: room.serverId as UUID,
        worldId: room.worldId as UUID,
        channelId: room.channelId as UUID,
        type: room.type as ChannelType,
        metadata: room.metadata as RoomMetadata,
      }));
      if (rooms.length === 0) return [];
      return rooms;
    });
  }

  /**
   * Asynchronously updates a room in the database based on the provided parameters.
   * @param {Room} room - The room object to update.
   * @returns {Promise<void>} A Promise that resolves when the room is updated.
   */
  async updateRoom(room: Room): Promise<void> {
    return this.withDatabase(async () => {
      await db
        .update(elizaRoomTable)
        .set({ ...room, agentId: this.agentId })
        .where(eq(elizaRoomTable.id, room.id));
    });
  }

  /**
   * Asynchronously creates a new room in the database based on the provided parameters.
   * @param {Room} room - The room object to create.
   * @returns {Promise<UUID>} A Promise that resolves to the ID of the created room.
   */
  async createRoom({
    id,
    name,
    agentId,
    source,
    type,
    channelId,
    serverId,
    worldId,
    metadata,
  }: Room): Promise<UUID> {
    if (!worldId) throw new Error('worldId is required');

    return this.withDatabase(async () => {
      const newRoomId = id || v4();
      await db
        .insert(elizaRoomTable)
        .values({
          id: newRoomId,
          name,
          agentId,
          source,
          type,
          channelId,
          serverId,
          worldId,
          metadata,
        })
        .onConflictDoNothing({ target: elizaRoomTable.id });
      return newRoomId as UUID;
    });
  }

  /**
   * Asynchronously deletes a room from the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to delete.
   * @returns {Promise<void>} A Promise that resolves when the room is deleted.
   */
  async deleteRoom(roomId: UUID): Promise<void> {
    if (!roomId) throw new Error('Room ID is required');
    return this.withDatabase(async () => {
      await db.transaction(async (tx) => {
        await tx.delete(elizaRoomTable).where(eq(elizaRoomTable.id, roomId));
      });
    });
  }

  /**
   * Asynchronously retrieves all rooms for a participant from the database based on the provided parameters.
   * @param {UUID} entityId - The ID of the entity to retrieve rooms for.
   * @returns {Promise<UUID[]>} A Promise that resolves to an array of room IDs.
   */
  async getRoomsForParticipant(entityId: UUID): Promise<UUID[]> {
    return this.withDatabase(async () => {
      const result = await db
        .select({ roomId: elizaParticipantTable.roomId })
        .from(elizaParticipantTable)
        .innerJoin(elizaRoomTable, eq(elizaParticipantTable.roomId, elizaRoomTable.id))
        .where(
          and(
            eq(elizaParticipantTable.entityId, entityId),
            eq(elizaRoomTable.agentId, this.agentId)
          )
        );

      return result.map((row) => row.roomId as UUID);
    });
  }

  /**
   * Asynchronously retrieves all rooms for a list of participants from the database based on the provided parameters.
   * @param {UUID[]} entityIds - The IDs of the entities to retrieve rooms for.
   * @returns {Promise<UUID[]>} A Promise that resolves to an array of room IDs.
   */
  async getRoomsForParticipants(entityIds: UUID[]): Promise<UUID[]> {
    return this.withDatabase(async () => {
      const result = await db
        .selectDistinct({ roomId: elizaParticipantTable.roomId })
        .from(elizaParticipantTable)
        .innerJoin(elizaRoomTable, eq(elizaParticipantTable.roomId, elizaRoomTable.id))
        .where(
          and(
            inArray(elizaParticipantTable.entityId, entityIds),
            eq(elizaRoomTable.agentId, this.agentId)
          )
        );

      return result.map((row) => row.roomId as UUID);
    });
  }

  /**
   * Asynchronously adds a participant to a room in the database based on the provided parameters.
   * @param {UUID} entityId - The ID of the entity to add to the room.
   * @param {UUID} roomId - The ID of the room to add the entity to.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating whether the participant was added successfully.
   */
  async addParticipant(entityId: UUID, roomId: UUID): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        // First, verify that the entity exists in the global database context
        // (not just for this agent)
        const entityExists = await this.verifyEntityExistsGlobally(entityId);

        if (!entityExists) {
          logger.warn(
            `Entity ${entityId} does not exist in the database. Cannot add as participant.`
          );
          return false;
        }

        // Now try to add the participant
        await db
          .insert(elizaParticipantTable)
          .values({
            entityId,
            roomId,
            agentId: this.agentId,
          })
          .onConflictDoNothing();

        // Verify the participant was added
        const participants = await this.getParticipantsForRoom(roomId);
        if (participants.includes(entityId)) {
          logger.debug(`Successfully added participant ${entityId} to room ${roomId}`);
          return true;
        } else {
          logger.warn(
            `Failed to add participant ${entityId} to room ${roomId} - not found after insert`
          );
          return false;
        }
      } catch (error) {
        logger.error('Error adding participant', {
          error: error instanceof Error ? error.message : String(error),
          entityId,
          roomId,
          agentId: this.agentId,
        });
        return false;
      }
    });
  }

  /**
   * Verifies that an entity exists in the global database context, not just for this agent.
   * This is necessary when working with multiple agents that may share entities.
   * @param entityId The ID of the entity to verify
   * @returns Promise<boolean> True if the entity exists in any context
   */
  private async verifyEntityExistsGlobally(entityId: UUID): Promise<boolean> {
    try {
      // First check if the entity exists for this agent
      const entityForAgent = await this.getEntityById(entityId);
      if (entityForAgent) {
        return true;
      }

      // If not found for this agent, check if it exists at all in the database
      // by performing a direct query that bypasses the agent filter
      const result = await db
        .select({ id: elizaEntityTable.id })
        .from(elizaEntityTable)
        .where(eq(elizaEntityTable.id, entityId))
        .limit(1);

      if (result.length > 0) {
        // Entity exists in another agent context, let's try to create a local reference
        try {
          // Get the original entity details
          const originalEntity = await db
            .select()
            .from(elizaEntityTable)
            .where(eq(elizaEntityTable.id, entityId))
            .limit(1);

          if (originalEntity.length > 0) {
            // Create a local reference to this entity
            const createdEntity = await this.createEntity({
              id: entityId,
              names: originalEntity[0].names || [],
              metadata: originalEntity[0].metadata || {},
              agentId: this.agentId,
              createdAt: Date.now(),
            });

            if (createdEntity) {
              logger.debug(
                `Auto-created local reference to entity ${entityId} from another agent context`
              );
              return true;
            }
          }
        } catch (error) {
          // If this fails, just log and continue
          logger.warn(`Failed to auto-create local reference to entity ${entityId}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }

        // Even if we couldn't create a local reference, the entity does exist
        return true;
      }

      return false;
    } catch (error) {
      logger.error('Error verifying entity existence', {
        error: error instanceof Error ? error.message : String(error),
        entityId,
      });
      // In case of error, we'll attempt to proceed anyway
      return true;
    }
  }

  /**
   * Asynchronously removes a participant from a room in the database based on the provided parameters.
   * @param {UUID} entityId - The ID of the entity to remove from the room.
   * @param {UUID} roomId - The ID of the room to remove the entity from.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating whether the participant was removed successfully.
   */
  async removeParticipant(entityId: UUID, roomId: UUID): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        const result = await db.transaction(async (tx) => {
          return await tx
            .delete(elizaParticipantTable)
            .where(
              and(
                eq(elizaParticipantTable.entityId, entityId),
                eq(elizaParticipantTable.roomId, roomId)
              )
            )
            .returning();
        });

        const removed = result.length > 0;
        logger.debug(`Participant ${removed ? 'removed' : 'not found'}:`, {
          entityId,
          roomId,
          removed,
        });

        return removed;
      } catch (error) {
        logger.error('Failed to remove participant:', {
          error: error instanceof Error ? error.message : String(error),
          entityId,
          roomId,
        });
        return false;
      }
    });
  }

  /**
   * Asynchronously retrieves all participants for an entity from the database based on the provided parameters.
   * @param {UUID} entityId - The ID of the entity to retrieve participants for.
   * @returns {Promise<Participant[]>} A Promise that resolves to an array of participants.
   */
  async getParticipantsForEntity(entityId: UUID): Promise<Participant[]> {
    return this.withDatabase(async () => {
      const result = await db
        .select({
          id: elizaParticipantTable.id,
          entityId: elizaParticipantTable.entityId,
          roomId: elizaParticipantTable.roomId,
        })
        .from(elizaParticipantTable)
        .where(eq(elizaParticipantTable.entityId, entityId));

      const entity = await this.getEntityById(entityId);

      if (!entity) {
        return [];
      }

      return result.map((row) => ({
        id: row.id as UUID,
        entity: entity,
      }));
    });
  }

  /**
   * Asynchronously retrieves all participants for a room from the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to retrieve participants for.
   * @returns {Promise<UUID[]>} A Promise that resolves to an array of entity IDs.
   */
  async getParticipantsForRoom(roomId: UUID): Promise<UUID[]> {
    return this.withDatabase(async () => {
      const result = await db
        .select({ entityId: elizaParticipantTable.entityId })
        .from(elizaParticipantTable)
        .where(eq(elizaParticipantTable.roomId, roomId));

      return result.map((row) => row.entityId as UUID);
    });
  }

  /**
   * Asynchronously retrieves the user state for a participant in a room from the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to retrieve the participant's user state for.
   * @param {UUID} entityId - The ID of the entity to retrieve the user state for.
   * @returns {Promise<"FOLLOWED" | "MUTED" | null>} A Promise that resolves to the participant's user state.
   */
  async getParticipantUserState(
    roomId: UUID,
    entityId: UUID
  ): Promise<'FOLLOWED' | 'MUTED' | null> {
    return this.withDatabase(async () => {
      const result = await db
        .select({ roomState: elizaParticipantTable.roomState })
        .from(elizaParticipantTable)
        .where(
          and(
            eq(elizaParticipantTable.roomId, roomId),
            eq(elizaParticipantTable.entityId, entityId),
            eq(elizaParticipantTable.agentId, this.agentId)
          )
        )
        .limit(1);

      return (result[0]?.roomState as 'FOLLOWED' | 'MUTED' | null) ?? null;
    });
  }

  /**
   * Asynchronously sets the user state for a participant in a room in the database based on the provided parameters.
   * @param {UUID} roomId - The ID of the room to set the participant's user state for.
   * @param {UUID} entityId - The ID of the entity to set the user state for.
   * @param {string} state - The state to set the participant's user state to.
   * @returns {Promise<void>} A Promise that resolves when the participant's user state is set.
   */
  async setParticipantUserState(
    roomId: UUID,
    entityId: UUID,
    state: 'FOLLOWED' | 'MUTED' | null
  ): Promise<void> {
    return this.withDatabase(async () => {
      try {
        await db.transaction(async (tx) => {
          await tx
            .update(elizaParticipantTable)
            .set({ roomState: state })
            .where(
              and(
                eq(elizaParticipantTable.roomId, roomId),
                eq(elizaParticipantTable.entityId, entityId),
                eq(elizaParticipantTable.agentId, this.agentId)
              )
            );
        });
      } catch (error) {
        logger.error('Failed to set participant user state:', {
          roomId,
          entityId,
          state,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    });
  }

  /**
   * Asynchronously creates a new relationship in the database based on the provided parameters.
   * @param {Object} params - The parameters for creating a new relationship.
   * @param {UUID} params.sourceEntityId - The ID of the source entity.
   * @param {UUID} params.targetEntityId - The ID of the target entity.
   * @param {string[]} [params.tags] - The tags for the relationship.
   * @param {Object} [params.metadata] - The metadata for the relationship.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating whether the relationship was created successfully.
   */
  async createRelationship(params: {
    sourceEntityId: UUID;
    targetEntityId: UUID;
    tags?: string[];
    metadata?: { [key: string]: unknown };
  }): Promise<boolean> {
    return this.withDatabase(async () => {
      const id = v4();
      const saveParams = {
        id,
        sourceEntityId: params.sourceEntityId,
        targetEntityId: params.targetEntityId,
        agentId: this.agentId,
        tags: params.tags || [],
        metadata: params.metadata || {},
      };
      try {
        await db.insert(elizaRelationshipTable).values(saveParams);
        return true;
      } catch (error) {
        logger.error('Error creating relationship:', {
          error: error instanceof Error ? error.message : String(error),
          saveParams,
        });
        return false;
      }
    });
  }

  /**
   * Asynchronously updates an existing relationship in the database based on the provided parameters.
   * @param {Relationship} relationship - The relationship object to update.
   * @returns {Promise<void>} A Promise that resolves when the relationship is updated.
   */
  async updateRelationship(relationship: Relationship): Promise<void> {
    return this.withDatabase(async () => {
      try {
        await db
          .update(elizaRelationshipTable)
          .set({
            tags: relationship.tags || [],
            metadata: relationship.metadata || {},
          })
          .where(eq(elizaRelationshipTable.id, relationship.id));
      } catch (error) {
        logger.error('Error updating relationship:', {
          error: error instanceof Error ? error.message : String(error),
          relationship,
        });
        throw error;
      }
    });
  }

  /**
   * Asynchronously retrieves a relationship from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving a relationship.
   * @param {UUID} params.sourceEntityId - The ID of the source entity.
   * @param {UUID} params.targetEntityId - The ID of the target entity.
   * @returns {Promise<Relationship | null>} A Promise that resolves to the relationship if found, null otherwise.
   */
  async getRelationship(params: {
    sourceEntityId: UUID;
    targetEntityId: UUID;
  }): Promise<Relationship | null> {
    return this.withDatabase(async () => {
      try {
        const result = await db
          .select()
          .from(elizaRelationshipTable)
          .where(
            and(
              eq(elizaRelationshipTable.sourceEntityId, params.sourceEntityId),
              eq(elizaRelationshipTable.targetEntityId, params.targetEntityId),
              eq(elizaRelationshipTable.agentId, this.agentId)
            )
          )
          .limit(1);

        if (result.length === 0) {
          return null;
        }

        return {
          id: result[0].id as UUID,
          sourceEntityId: result[0].sourceEntityId as UUID,
          targetEntityId: result[0].targetEntityId as UUID,
          agentId: result[0].agentId as UUID,
          tags: result[0].tags || [],
          metadata: result[0].metadata || {},
          createdAt: result[0].createdAt?.toString(),
        };
      } catch (error) {
        logger.error('Error getting relationship:', {
          error: error instanceof Error ? error.message : String(error),
          params,
        });
        return null;
      }
    });
  }

  /**
   * Asynchronously retrieves all relationships from the database based on the provided parameters.
   * @param {Object} params - The parameters for retrieving relationships.
   * @param {UUID} params.entityId - The ID of the entity to retrieve relationships for.
   * @param {string[]} [params.tags] - The tags to filter relationships by.
   * @returns {Promise<Relationship[]>} A Promise that resolves to an array of relationships.
   */
  async getRelationships(params: { entityId: UUID; tags?: string[] }): Promise<Relationship[]> {
    return this.withDatabase(async () => {
      const conditions = [
        or(
          eq(elizaRelationshipTable.sourceEntityId, params.entityId),
          eq(elizaRelationshipTable.targetEntityId, params.entityId)
        ),
        eq(elizaRelationshipTable.agentId, this.agentId),
        ...(params.tags && params.tags.length > 0
          ? [
              sql`${elizaRelationshipTable.tags} @> ARRAY[${sql.raw(
                params.tags.map((tag) => `'${tag.replace(/'/g, "''")}'`).join(', ')
              )}]::text[]`,
            ]
          : []),
      ];

      const results = await db
        .select()
        .from(elizaRelationshipTable)
        .where(and(...conditions));

      return results.map((row) => ({
        id: row.id as UUID,
        sourceEntityId: row.sourceEntityId as UUID,
        targetEntityId: row.targetEntityId as UUID,
        agentId: row.agentId as UUID,
        tags: row.tags || [],
        metadata: row.metadata || {},
        createdAt: row.createdAt?.toString(),
      }));
    });
  }

  /**
   * Asynchronously retrieves a cache value from the database based on the provided key.
   * @param {string} key - The key to retrieve the cache value for.
   * @returns {Promise<T | undefined>} A Promise that resolves to the cache value if found, undefined otherwise.
   */
  async getCache<T>(key: string): Promise<T | undefined> {
    return this.withDatabase(async () => {
      try {
        const result = await db
          .select()
          .from(elizaCacheTable)
          .where(and(eq(elizaCacheTable.agentId, this.agentId), eq(elizaCacheTable.key, key)));

        return result[0]?.value as T | undefined;
      } catch (error) {
        logger.error('Error fetching cache', {
          error: error instanceof Error ? error.message : String(error),
          key: key,
          agentId: this.agentId,
        });
        return undefined;
      }
    });
  }

  /**
   * Asynchronously sets a cache value in the database based on the provided key and value.
   * @param {string} key - The key to set the cache value for.
   * @param {T} value - The value to set in the cache.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating whether the cache value was set successfully.
   */
  async setCache<T>(key: string, value: T): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        await db.transaction(async (tx) => {
          await tx
            .insert(elizaCacheTable)
            .values({
              key: key,
              agentId: this.agentId,
              value: value,
            })
            .onConflictDoUpdate({
              target: [elizaCacheTable.key, elizaCacheTable.agentId],
              set: {
                value: value,
              },
            });
        });
        return true;
      } catch (error) {
        logger.error('Error setting cache', {
          error: error instanceof Error ? error.message : String(error),
          key: key,
          agentId: this.agentId,
        });
        return false;
      }
    });
  }

  /**
   * Asynchronously deletes a cache value from the database based on the provided key.
   * @param {string} key - The key to delete the cache value for.
   * @returns {Promise<boolean>} A Promise that resolves to a boolean indicating whether the cache value was deleted successfully.
   */
  async deleteCache(key: string): Promise<boolean> {
    return this.withDatabase(async () => {
      try {
        await db.transaction(async (tx) => {
          await tx
            .delete(elizaCacheTable)
            .where(and(eq(elizaCacheTable.agentId, this.agentId), eq(elizaCacheTable.key, key)));
        });
        return true;
      } catch (error) {
        logger.error('Error deleting cache', {
          error: error instanceof Error ? error.message : String(error),
          key: key,
          agentId: this.agentId,
        });
        return false;
      }
    });
  }

  /**
   * Asynchronously creates a new world in the database based on the provided parameters.
   * @param {World} world - The world object to create.
   * @returns {Promise<UUID>} A Promise that resolves to the ID of the created world.
   */
  async createWorld(world: World): Promise<UUID> {
    return this.withDatabase(async () => {
      const newWorldId = world.id || v4();
      await db.insert(elizaWorldTable).values({
        ...world,
        id: newWorldId,
        name: world.name || '',
      });
      return newWorldId;
    });
  }

  /**
   * Asynchronously retrieves a world from the database based on the provided parameters.
   * @param {UUID} id - The ID of the world to retrieve.
   * @returns {Promise<World | null>} A Promise that resolves to the world if found, null otherwise.
   */
  async getWorld(id: UUID): Promise<World | null> {
    return this.withDatabase(async () => {
      const result = await db.select().from(elizaWorldTable).where(eq(elizaWorldTable.id, id));
      return result[0] as World | null;
    });
  }

  /**
   * Asynchronously retrieves all worlds from the database based on the provided parameters.
   * @returns {Promise<World[]>} A Promise that resolves to an array of worlds.
   */
  async getAllWorlds(): Promise<World[]> {
    return this.withDatabase(async () => {
      const result = await db
        .select()
        .from(elizaWorldTable)
        .where(eq(elizaWorldTable.agentId, this.agentId));
      return result as World[];
    });
  }

  /**
   * Asynchronously updates an existing world in the database based on the provided parameters.
   * @param {World} world - The world object to update.
   * @returns {Promise<void>} A Promise that resolves when the world is updated.
   */
  async updateWorld(world: World): Promise<void> {
    return this.withDatabase(async () => {
      await db.update(elizaWorldTable).set(world).where(eq(elizaWorldTable.id, world.id));
    });
  }

  /**
   * Asynchronously removes a world from the database based on the provided parameters.
   * @param {UUID} id - The ID of the world to remove.
   * @returns {Promise<void>} A Promise that resolves when the world is removed.
   */
  async removeWorld(id: UUID): Promise<void> {
    return this.withDatabase(async () => {
      await db.delete(elizaWorldTable).where(eq(elizaWorldTable.id, id));
    });
  }

  /**
   * Asynchronously creates a new task in the database based on the provided parameters.
   * @param {Task} task - The task object to create.
   * @returns {Promise<UUID>} A Promise that resolves to the ID of the created task.
   */
  async createTask(task: Task): Promise<UUID> {
    if (!task.worldId) {
      throw new Error('worldId is required');
    }
    return this.withRetry(async () => {
      return this.withDatabase(async () => {
        const now = new Date();
        const metadata = task.metadata || {};

        const values = {
          id: task.id as UUID,
          name: task.name,
          description: task.description,
          roomId: task.roomId as UUID,
          worldId: task.worldId as UUID,
          tags: task.tags,
          metadata: metadata,
          createdAt: now,
          updatedAt: now,
          agentId: this.agentId as UUID,
        };
        const result = await db.insert(elizaTaskTable).values(values).returning();

        return result[0].id as UUID;
      });
    });
  }

  /**
   * Asynchronously retrieves tasks based on specified parameters.
   * @param params Object containing optional roomId, tags, and entityId to filter tasks
   * @returns Promise resolving to an array of Task objects
   */
  async getTasks(params: {
    roomId?: UUID;
    tags?: string[];
    entityId?: UUID; // Added entityId parameter
  }): Promise<Task[]> {
    return this.withRetry(async () => {
      return this.withDatabase(async () => {
        const result = await db
          .select()
          .from(elizaTaskTable)
          .where(
            and(
              eq(elizaTaskTable.agentId, this.agentId),
              ...(params.roomId ? [eq(elizaTaskTable.roomId, params.roomId)] : []),
              ...(params.tags && params.tags.length > 0
                ? [
                    sql`${elizaTaskTable.tags} @> ARRAY[${sql.raw(
                      params.tags.map((t) => `'${t.replace(/'/g, "''")}'`).join(', ')
                    )}]::text[]`,
                  ]
                : [])
            )
          );

        return result.map((row) => ({
          id: row.id as UUID,
          name: row.name,
          description: row.description ?? '',
          roomId: row.roomId as UUID,
          worldId: row.worldId as UUID,
          tags: row.tags || [],
          metadata: row.metadata as TaskMetadata,
        }));
      });
    });
  }

  /**
   * Asynchronously retrieves a specific task by its name.
   * @param name The name of the task to retrieve
   * @returns Promise resolving to the Task object if found, null otherwise
   */
  async getTasksByName(name: string): Promise<Task[]> {
    return this.withRetry(async () => {
      return this.withDatabase(async () => {
        const result = await db
          .select()
          .from(elizaTaskTable)
          .where(and(eq(elizaTaskTable.name, name), eq(elizaTaskTable.agentId, this.agentId)));

        return result.map((row) => ({
          id: row.id as UUID,
          name: row.name,
          description: row.description ?? '',
          roomId: row.roomId as UUID,
          worldId: row.worldId as UUID,
          tags: row.tags || [],
          metadata: (row.metadata || {}) as TaskMetadata,
        }));
      });
    });
  }

  /**
   * Asynchronously retrieves a specific task by its ID.
   * @param id The UUID of the task to retrieve
   * @returns Promise resolving to the Task object if found, null otherwise
   */
  async getTask(id: UUID): Promise<Task | null> {
    return this.withRetry(async () => {
      return this.withDatabase(async () => {
        const result = await db
          .select()
          .from(elizaTaskTable)
          .where(and(eq(elizaTaskTable.id, id), eq(elizaTaskTable.agentId, this.agentId)))
          .limit(1);

        if (result.length === 0) {
          return null;
        }

        const row = result[0];
        return {
          id: row.id as UUID,
          name: row.name,
          description: row.description ?? '',
          roomId: row.roomId as UUID,
          worldId: row.worldId as UUID,
          tags: row.tags || [],
          metadata: (row.metadata || {}) as TaskMetadata,
        };
      });
    });
  }

  /**
   * Asynchronously updates an existing task in the database.
   * @param id The UUID of the task to update
   * @param task Partial Task object containing the fields to update
   * @returns Promise resolving when the update is complete
   */
  async updateTask(id: UUID, task: Partial<Task>): Promise<void> {
    await this.withRetry(async () => {
      await this.withDatabase(async () => {
        const updateValues: Partial<Task> = {};

        // Add fields to update if they exist in the partial task object
        if (task.name !== undefined) updateValues.name = task.name;
        if (task.description !== undefined) updateValues.description = task.description;
        if (task.roomId !== undefined) updateValues.roomId = task.roomId;
        if (task.worldId !== undefined) updateValues.worldId = task.worldId;
        if (task.tags !== undefined) updateValues.tags = task.tags;

        task.updatedAt = Date.now();

        // Handle metadata updates
        if (task.metadata) {
          // Get current task to merge metadata
          const currentTask = await this.getTask(id);
          if (currentTask) {
            const currentMetadata = currentTask.metadata || {};
            const newMetadata = {
              ...currentMetadata,
              ...task.metadata,
            };
            updateValues.metadata = newMetadata;
          } else {
            updateValues.metadata = {
              ...task.metadata,
            };
          }
        }

        await db
          .update(elizaTaskTable)
          // createdAt is hella borked, number / Date
          .set(updateValues as any)
          .where(and(eq(elizaTaskTable.id, id), eq(elizaTaskTable.agentId, this.agentId)));
      });
    });
  }

  /**
   * Asynchronously deletes a task from the database.
   * @param id The UUID of the task to delete
   * @returns Promise resolving when the deletion is complete
   */
  async deleteTask(id: UUID): Promise<void> {
    await this.withRetry(async () => {
      await this.withDatabase(async () => {
        await db
          .delete(elizaTaskTable)
          .where(and(eq(elizaTaskTable.id, id), eq(elizaTaskTable.agentId, this.agentId)));
      });
    });
  }

  /**
   * Asynchronously retrieves group chat memories from all rooms under a given server.
   * It fetches all room IDs associated with the `serverId`, then retrieves memories
   * from those rooms in descending order (latest to oldest), with an optional count limit.
   *
   * @param {Object} params - Parameters for fetching memories.
   * @param {UUID} params.serverId - The server ID to fetch memories for.
   * @param {number} [params.count] - The maximum number of memories to retrieve.
   * @returns {Promise<Memory[]>} - A promise that resolves to an array of memory objects.
   */
  async getMemoriesByServerId(params: { serverId: UUID; count?: number }): Promise<Memory[]> {
    return this.withDatabase(async () => {
      // Step 1: Fetch all room IDs associated with the given serverId
      const roomIdsResult = await db
        .select({ roomId: elizaRoomTable.id })
        .from(elizaRoomTable)
        .where(eq(elizaRoomTable.serverId, params.serverId));

      if (roomIdsResult.length === 0) return [];

      const roomIds = roomIdsResult.map((row) => row.roomId);

      // Step 2: Fetch all memories for these rooms, ordered from latest to oldest
      const query = db
        .select({
          memory: elizaMemoryTable,
          embedding: elizaEmbeddingTable[this.embeddingDimension],
        })
        .from(elizaMemoryTable)
        .leftJoin(elizaEmbeddingTable, eq(elizaEmbeddingTable.memoryId, elizaMemoryTable.id))
        .where(inArray(elizaMemoryTable.roomId, roomIds))
        .orderBy(desc(elizaMemoryTable.createdAt));

      // Step 3: Apply the count limit if provided
      const rows = params.count ? await query.limit(params.count) : await query;

      return rows.map((row) => ({
        id: row.memory.id as UUID,
        type: row.memory.type,
        createdAt: row.memory.createdAt,
        content:
          typeof row.memory.content === 'string'
            ? JSON.parse(row.memory.content)
            : row.memory.content,
        entityId: row.memory.entityId as UUID,
        agentId: row.memory.agentId as UUID,
        roomId: row.memory.roomId as UUID,
        unique: row.memory.unique,
        embedding: row.embedding ?? undefined,
      }));
    });
  }

  /**
   * Asynchronously deletes all rooms associated with a specific serverId.
   * @param {UUID} serverId - The server ID to delete rooms for.
   * @returns {Promise<void>} A Promise that resolves when the rooms are deleted.
   */
  async deleteRoomsByServerId(serverId: UUID): Promise<void> {
    return this.withDatabase(async () => {
      await db.transaction(async (tx) => {
        const roomIdsResult = await tx
          .select({ roomId: elizaRoomTable.id })
          .from(elizaRoomTable)
          .where(eq(elizaRoomTable.serverId, serverId));

        if (roomIdsResult.length === 0) return;

        const roomIds = roomIdsResult.map((row) => row.roomId);

        await tx
          .delete(elizaEmbeddingTable)
          .where(
            inArray(
              elizaEmbeddingTable.memoryId,
              tx
                .select({ id: elizaMemoryTable.id })
                .from(elizaMemoryTable)
                .where(inArray(elizaMemoryTable.roomId, roomIds))
            )
          );
        await tx.delete(elizaMemoryTable).where(inArray(elizaMemoryTable.roomId, roomIds));

        await tx
          .delete(elizaParticipantTable)
          .where(inArray(elizaParticipantTable.roomId, roomIds));

        await tx.delete(elizaLogTable).where(inArray(elizaLogTable.roomId, roomIds));

        await tx.delete(elizaRoomTable).where(inArray(elizaRoomTable.id, roomIds));
      });

      logger.debug('Rooms and related logs deleted successfully for server:', {
        serverId,
      });
    });
  }
}
