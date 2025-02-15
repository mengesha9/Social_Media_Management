import { InferResponseType, InferRequestType } from "hono/client"
import { useMutation } from "@tanstack/react-query"
import { client } from "@/lib/rpc"
import { agentApiSchema } from "@/features/agents/lib/schemas"
import { z } from "zod"
import { useRouter } from "next/navigation"

type ResponseType = {
  message: string
  success: boolean
}

type RequestType = {
  id: string
  agentId: string
  runningState: "running" | "stopped" | "error" | "disabled"
  agentConfig?: z.infer<typeof agentApiSchema>
}

const startAgent = async (config: z.infer<typeof agentApiSchema>) => {
  const response = await fetch(`http://localhost:8080/agent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(config),
  })
  if (!response.ok) {
    throw new Error("Failed to start agent")
  }

  // Get the raw response text
  const responseText = await response.text()
  console.log("Raw response from Go API:", responseText)

  // Check if the response is a UUID (simple regex check)
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      responseText
    )
  ) {
    return responseText // Return the UUID directly
  }

  // If not a UUID, try parsing as JSON
  try {
    const data = JSON.parse(responseText)
    if (data && typeof data === "string") {
      return data
    } else if (data && data.data && data.data.id) {
      return data.data.id
    } else if (data && data.id) {
      return data.id
    }
    throw new Error("No agent ID found in response")
  } catch (error) {
    if (/^[0-9a-f-]+$/i.test(responseText)) {
      // If it looks like a UUID but didn't match the strict pattern
      return responseText
    }
    console.error("Error parsing response:", error)
    console.error("Response text was:", responseText)
    throw new Error("Failed to parse agent response")
  }
}

const stopAgent = async (agentId: string) => {
  const response = await fetch(`http://localhost:8080/agent/${agentId}`, {
    method: "DELETE",
  })
  if (!response.ok) {
    throw new Error("Failed to stop agent")
  }
  // Don't try to parse response as JSON since Go API returns empty response
  return { success: true }
}

const updateFirebaseStatus = async (
  id: string,
  runningState: string,
  agentId: string
) => {
  const response = await fetch(`/api/agent/agents/${id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      runningState,
      agentId,
      status: {
        active: runningState === "running",
        lastActive: new Date().toISOString(),
      },
    }),
  })
  if (!response.ok) {
    throw new Error("Failed to update agent status")
  }
  return response.json()
}

export const useUpdateAgentStatus = () => {
  const router = useRouter()

  const mutation = useMutation<ResponseType, Error, RequestType>({
    mutationFn: async ({ id, agentId, runningState, agentConfig }) => {
      try {
        // First stop the agent if it's running
        if (agentId) {
          await stopAgent(agentId)
          // Update Firebase to show agent is stopped
          await updateFirebaseStatus(id, "disabled", "")
        }

        // If we're starting the agent
        if (runningState === "running" && agentConfig) {
          // Start the container and get the new agent ID
          const newAgentId = await startAgent(agentConfig)
          console.log("Got new agent ID:", newAgentId)

          // Then update Firebase status with the new agent ID
          await updateFirebaseStatus(id, runningState, newAgentId)

          return {
            message: "Agent updated and started successfully",
            success: true,
          }
        }

        // If we're just stopping the agent, we've already updated Firebase above
        return { message: "Agent stopped successfully", success: true }
      } catch (error) {
        console.error("Error in update agent status:", error)
        // Ensure agent is marked as disabled in Firebase if there's an error
        if (id) {
          try {
            await updateFirebaseStatus(id, "disabled", "")
          } catch (firebaseError) {
            console.error("Error updating Firebase status:", firebaseError)
          }
        }
        throw error
      }
    },
  })

  return mutation
}
