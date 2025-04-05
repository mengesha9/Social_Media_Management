/**
 * Agent Types Module
 * 
 * Defines type definitions related to agents within the application.
 * These types model the structure and behavior of AI agents and their runtime status.
 */

import { agentsTable } from "@/new-src/db/schema/agent/agent-schema"
import { InferSelectModel } from "drizzle-orm"

/**
 * Agent Schema Type
 * 
 * Represents the data structure of an agent as stored in the database.
 * Uses Drizzle ORM's type inference to automatically generate the type
 * based on the database schema definition.
 * 
 * Includes properties like:
 * - id: Unique identifier
 * - userId: Owner of the agent
 * - name: Display name
 * - createdAt: Timestamp of creation
 * - configuration parameters and settings
 */
export type AgentSchema = InferSelectModel<typeof agentsTable>

/**
 * Agent Status Schema Type
 * 
 * Maps agent IDs to their current runtime status.
 * Used to track which agents are currently active/running in the system.
 * 
 * @property {boolean} [key: string] - For each agent ID (key), the value
 * indicates whether the agent is currently active (true) or inactive (false)
 */
export type AgentStatusSchema = {
  [key: string]: boolean
}
