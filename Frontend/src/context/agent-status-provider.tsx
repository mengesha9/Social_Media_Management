"use client"
import { useToast } from "@/hooks/use-toast"
import React, { createContext, useContext, useEffect, useState } from "react"
import useUser from "@/hooks/use-user"

interface AgentStatusContextType {
  agentStatus: Record<string, boolean>
  handleStatusChange: (agentId: string, status: boolean) => Promise<void>
  isLoading: "all" | string | null
}

const AgentStatusContext = createContext<AgentStatusContextType>(
  {} as AgentStatusContextType
)

const HEALTH_CHECK_INTERVAL = 30000 // 30 seconds

export function AgentStatusProvider({
  agentIds,
  children,
}: {
  agentIds: string[]
  children: React.ReactNode
}) {
  const [isLoading, setIsLoading] = useState<"all" | string | null>("all")
  const [agentStatus, setAgentStatus] = useState<Record<string, boolean>>({})
  const { toast } = useToast()
  const { user } = useUser()

  const fetchStatus = async (
    agentIdsToFetch: string[] | string,
    abortSignal: AbortSignal
  ) => {
    if (!user) return

    setIsLoading("all")
    try {
      const queryParam =
        typeof agentIdsToFetch === "string"
          ? agentIdsToFetch
          : agentIds.join(",")

      console.log("Fetching status for agent IDs:", queryParam)

      if (!queryParam) {
        console.warn("No agent IDs to fetch status for")
        setAgentStatus({})
        return
      }

      const response = await fetch(
        `http://localhost:8080/user/agents/status?agentIds=${queryParam}`,
        {
          signal: abortSignal,
          headers: {
            "X-User-ID": user.id,
          },
        }
      )

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const rawText = await response.text()
      console.log("Raw response:", rawText)

      try {
        const data = JSON.parse(rawText)
        setAgentStatus(data)
      } catch (parseError: unknown) {
        if (parseError instanceof Error) {
          console.error("JSON parse error:", parseError)
          console.error("Raw text that failed to parse:", rawText)
          throw new Error(
            `Failed to parse JSON response: ${parseError.message}`
          )
        }
        throw new Error("Failed to parse JSON response")
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return // Don't show error toast for aborted requests
      }
      console.error("Error fetching agent status:", error)
      toast({
        title: "Error fetching agent status",
        description: "Please try again later",
        variant: "destructive",
      })
      // set it to an object with all the agentIds as keys and false as values
      setAgentStatus(
        agentIds.reduce((acc, id) => ({ ...acc, [id]: false }), {})
      )
    } finally {
      setIsLoading(null)
    }
  }

  const handleStatusChange = async (agentId: string, status: boolean) => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to perform this action",
        variant: "destructive",
      })
      return
    }

    setIsLoading(agentId)
    try {
      const endpoint = status
        ? `http://localhost:8080/user/agent/${agentId}`
        : `http://localhost:8080/user/agent/${agentId}/stop`

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-ID": user.id,
        },
      })

      if (!response.ok) {
        throw new Error(`Failed to ${status ? "start" : "stop"} agent`)
      }

      // Update local state
      setAgentStatus((prev) => ({ ...prev, [agentId]: status }))

      toast({
        title: `Agent ${status ? "Started" : "Stopped"}`,
        description: `Agent has been ${status ? "started" : "stopped"} successfully`,
      })
    } catch (error) {
      console.error(`Failed to ${status ? "start" : "stop"} agent:`, error)
      toast({
        title: "Error",
        description: `Failed to ${status ? "start" : "stop"} agent. Please try again.`,
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  useEffect(() => {
    const abortController = new AbortController()
    fetchStatus(agentIds, abortController.signal)

    return () => {
      abortController.abort()
    }
  }, [agentIds])

  return (
    <AgentStatusContext.Provider
      value={{ agentStatus, handleStatusChange, isLoading }}
    >
      {children}
    </AgentStatusContext.Provider>
  )
}

export function useAgentStatus() {
  const context = useContext(AgentStatusContext)
  if (context === null) {
    throw new Error("useAgentStatus must be used within an AgentStatusProvider")
  }
  return context
}
