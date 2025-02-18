"use client"
import { useToast } from "@/hooks/use-toast"
import React, { createContext, useContext, useEffect, useState } from "react"

interface AgentStatusContextType {
  agentStatus: Record<string, boolean>
  handleStatusChange: (agentId: string, status: boolean) => Promise<void>
  isLoading: "all" | string | null
}

const AgentStatusContext = createContext<AgentStatusContextType>(
  {} as AgentStatusContextType
)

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

  const fetchStatus = async (
    agentIdsToFetch: string[] | string,
    abortSignal: AbortSignal
  ) => {
    if (agentIdsToFetch.length === 0) {
      setIsLoading(null)
      setAgentStatus({})
      return
    }
    setIsLoading("all")
    try {
      const response = await fetch(
        `http://localhost:8080/user/agents/status?agentIds=${
          typeof agentIdsToFetch === "string"
            ? agentIdsToFetch
            : agentIds.join(",")
        }`,
        { signal: abortSignal }
      )
      if (response.status !== 200) {
        console.error("Failed to fetch agent status", response)
        throw new Error("Failed to fetch agent status")
      }
      const data = await response.json()
      setAgentStatus(data)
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
      setAgentStatus(agentIds.reduce((acc, id) => ({ ...acc, [id]: null }), {}))
    } finally {
      setIsLoading(null)
    }
  }

  const handleStatusChange = async (agentId: string, status: boolean) => {
    setIsLoading(agentId)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    setAgentStatus((prev) => ({ ...prev, [agentId]: status }))
    setIsLoading(null)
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
