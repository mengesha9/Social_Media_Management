import { hc } from "hono/client"
import { agentApiSchema } from "@/features/agents/lib/schemas"
import { z } from "zod"

// TODO: Create a .env.local file and add the API_URL to it (https://localhost:3000)
const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

// Export the type so it's used as both a type and value
export type AgentApi = {
  "create-agent": {
    json: z.infer<typeof agentApiSchema>
  }
  "agents/:id/status": {
    json: {
      runningState: "running" | "stopped" | "error" | "disabled"
    }
  }
  "update-agent/:id": {
    json: z.infer<typeof agentApiSchema>
  }
}

export const client = hc(baseUrl)

// Export typed paths for use in components
export const apiPaths = {
  createAgent: "/api/agent/create-agent",
  updateStatus: (id: string) => `/api/agent/agents/${id}/status`,
  updateAgent: (id: string) => `/api/agent/update-agent/${id}`,
} as const
