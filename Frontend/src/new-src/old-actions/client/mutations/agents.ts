/**
 * Client-side mutations for agent operations
 * This file contains the actual implementation of API calls
 * To be used by the client-side action files
 */

import { createClient } from "@/lib/utils/supabase/client"
import { fetchWithAuthClient } from "../utils/fetch-client-utils"

export const postAgentStatus = async (
  userId: string,
  agentId: string,
  action: "start" | "stop",
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
}> => {
  try {
    const supabase = createClient()
    const { data } = await supabase.auth.getSession()
    const session = data.session

    if (!session) {
      return {
        success: false,
        error: "No active session",
      }
    }

    if (!userId || !agentId || !action) {
      return {
        success: false,
        error: "Missing required parameters",
      }
    }

    // Get the GO_API_URL from env or config
    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    if (!GO_API_URL) {
      return {
        success: false,
        error: "Missing API URL configuration",
      }
    }

    const response = await fetchWithAuthClient(
      `${GO_API_URL}/user/agent/${agentId}/${action}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal, // Pass the AbortSignal to the fetch call
      },
      30000 // 30 second timeout
    )

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to update agent status",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error changing agent status:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

export const deleteAgent = async (
  userId: string,
  agentId: string,
  signal?: AbortSignal
): Promise<{ success: boolean; error?: string }> => {
  try {
    const supabase = createClient()
    const { data } = await supabase.auth.getSession()
    const session = data.session

    if (!session) {
      return {
        success: false,
        error: "No active session",
      }
    }

    if (!userId || !agentId) {
      return {
        success: false,
        error: "Missing required parameters",
      }
    }

    // Get the GO_API_URL from env or config
    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    if (!GO_API_URL) {
      return {
        success: false,
        error: "Missing API URL configuration",
      }
    }

    const response = await fetchWithAuthClient(
      `${GO_API_URL}/user/agent/${agentId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        signal, // Pass the AbortSignal to the fetch call
      },
      30000 // 30 second timeout
    )

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to delete agent",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error deleting agent:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    }
  }
}
