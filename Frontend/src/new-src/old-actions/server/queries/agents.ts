"use server"

import { db } from "@/db"
import { fetchFromServer } from "@/new-src/actions/server/utils/fetch-server-utils"
import { agentsTable } from "@/new-src/db/schema"
import { getServerEnvVar } from "@/new-src/utils/env"
import { desc, eq } from "drizzle-orm"
import { Agent } from "../../types/agent"
import { DatabaseError } from "../utils/errors"

export const getAgentsByUserId = async (
  userId: string,
  signal?: AbortSignal
): Promise<Agent[]> => {
  try {
    // Note: Drizzle ORM doesn't directly support AbortSignal, but the underlying database
    // connection might abort if signal is triggered during a long-running query
    return await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: desc(agentsTable.createdAt),
    })
  } catch (error) {
    // Check if the error was caused by an aborted request
    if (signal?.aborted) {
      throw new Error("Request was aborted")
    }
    throw new DatabaseError(
      `Failed to get agents: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export const fetchAgentStatus = async (
  userId: string,
  agentIds: string[],
  signal?: AbortSignal
): Promise<{ [key: string]: boolean }> => {
  // Get the API URL using the environment utility - make sure to await it
  const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL")

  // If the agent IDs are a string, return the agent IDs
  // Otherwise, join the agent IDs with a comma
  const query = typeof agentIds === "string" ? agentIds : agentIds.join(",")

  // Use fetchFromServer with authentication disabled since we're using custom auth
  const response = await fetchFromServer(
    `${GO_API_URL}/user/agents/status?agentIds=${query}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      signal, // Pass the AbortSignal to the fetch call
    },
    30000, // 30 second timeout
    true, // We need auth token for this request
    2 // Retry up to 2 times for reliability
  )

  // If the response is not ok, throw an error
  if (!response.ok) {
    throw new Error(`Failed to fetch agent status: ${response.statusText}`)
  }

  // Parse the response as JSON
  return await response.json()
}
