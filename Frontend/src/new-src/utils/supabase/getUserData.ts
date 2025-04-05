// Gets complete info of user

import { db } from "@/db"
import { usersTable } from "@/new-src/db/schema/user/user-schema"
import { createClient } from "@/new-src/utils/supabase/server"
import { eq } from "drizzle-orm"

/**
 * The user data type - represents a user with optional relations
 */
export type UserData = typeof usersTable.$inferSelect & {
  agents?: Record<string, unknown>[]
  subscriptions?: Record<string, unknown>[]
  agentRuntimeSessions?: Record<string, unknown>[]
  ongoingAgentRuntimeSessions?: Record<string, unknown>[]
}

/**
 * Options for the getUserData function
 * @param userId - The user ID
 * @param withAgents - Whether to include the agents in the user data
 * @param withSubscriptions - Whether to include the subscriptions in the user data
 * @param withAgentRuntimeSessions - Whether to include the agent runtime sessions in the user data
 * @param withOngoingAgentRuntimeSessions - Whether to include the ongoing agent runtime sessions in the user data
 * @returns {GetUserDataResponse} The user data
 */
interface GetUserDataOptions {
  userId?: string
  withAgents?: boolean
  withSubscriptions?: boolean
  withAgentRuntimeSessions?: boolean
  withOngoingAgentRuntimeSessions?: boolean
}

/**
 * Response object for getUserData
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message if the operation failed
 * @property {UserData} [data] - The user data
 */
interface GetUserDataResponse {
  success: boolean
  error?: string
  data?: UserData
}

/**
 * Get the user data
 * @param {GetUserDataOptions} options - The options for the get user data
 * @param {string} [options.userId] - The user ID
 * @param {boolean} [options.withAgents] - Whether to include the agents in the user data
 * @param {boolean} [options.withSubscriptions] - Whether to include the subscriptions in the user data
 * @param {boolean} [options.withAgentRuntimeSessions] - Whether to include the agent runtime sessions in the user data
 * @param {boolean} [options.withOngoingAgentRuntimeSessions] - Whether to include the ongoing agent runtime sessions in the user data
 * @returns {GetUserDataResponse} The user data
 * @returns {GetUserDataResponse.success} - Whether the operation was successful
 * @returns {GetUserDataResponse.error} - Error message if the operation failed
 * @returns {GetUserDataResponse.data} - The user data
 * @throws {Error} If the user is not found
 * @throws {Error} If the user data fails to fetch
 */
export async function getUserData({
  userId,
  withAgents = true,
  withSubscriptions = true,
  withAgentRuntimeSessions = true,
  withOngoingAgentRuntimeSessions = true,
}: GetUserDataOptions): Promise<GetUserDataResponse> {
  try {
    // Initialize the user database ID
    let userDatabaseId: string

    // If the user ID is not provided, get the user ID from the current user
    // Else, set the user database ID to the provided user ID
    if (!userId) {
      // Create the client
      const client = await createClient()

      // Get the user
      const user = await client.auth.getUser()

      // If the user is not found, throw an error
      if (!user.data.user) {
        throw new Error("User not found")
      }

      // Set the user database ID
      userDatabaseId = user.data.user.id
    } else {
      // Set the user database ID
      userDatabaseId = userId
    }

    // Create the with object conditionally
    const withRelations: Record<string, true> = {}

    // If the withAgents flag is true, add the agents relation
    if (withAgents) withRelations.agents = true

    // If the withSubscriptions flag is true, add the subscriptions relation
    if (withSubscriptions) withRelations.subscriptions = true

    // If the withAgentRuntimeSessions flag is true, add the agentRuntimeSessions relation
    if (withAgentRuntimeSessions) withRelations.agentRuntimeSessions = true

    // If the withOngoingAgentRuntimeSessions flag is true, add the ongoingAgentRuntimeSessions relation
    if (withOngoingAgentRuntimeSessions)
      withRelations.ongoingAgentRuntimeSessions = true

    // Get the user data
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userDatabaseId),
      with: withRelations,
    })

    // If the user is not found, throw an error
    if (!user) {
      throw new Error("User not found")
    }

    // Return the user data
    return {
      success: true,
      data: user,
    }
  } catch (error) {
    // Log the error
    console.error("Error fetching user data: ", error)

    // Return false if the user data fails to fetch
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Error fetching user data",
    }
  }
}
