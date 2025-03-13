"use client"
import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import React, { createContext, useContext, useEffect, useState } from "react"

const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

interface AgentStatusContextType {
  agentStatus: Record<string, boolean>
  handleStatusChange: (agentId: string, status: boolean) => Promise<void>
  isLoading: "all" | string | null
  user: UserInfo
}

const AgentStatusContext = createContext<AgentStatusContextType>(
  {} as AgentStatusContextType
)

export function AgentStatusProvider({
  agentIds,
  children,
  user,
}: {
  agentIds: string[]
  children: React.ReactNode
  user: UserInfo
}) {
  const [isLoading, setIsLoading] = useState<"all" | string | null>("all")
  const [agentStatus, setAgentStatus] = useState<Record<string, boolean>>({})
  const { toast } = useToast()

  useEffect(() => {
    if (!GO_API_URL) {
      toast({
        title: "Error",
        description: "GO_API_URL is not defined",
        variant: "destructive",
      })
    }
  }, [toast])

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
        `${GO_API_URL}/user/agents/status?userId=${user!.id}`,
        { signal: abortSignal }
      )

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const json = await response.json() // this is an array of agentIds, the ones present are the ones running

      setAgentStatus(
        agentIds.reduce(
          (acc: Record<string, boolean>, id: string) => ({
            ...acc,
            [id]: json.includes(id),
          }),
          {}
        )
      )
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
    setIsLoading(agentId)
    try {
      console.log("Fetching agent data for agent ID:", agentId)
      const agentResponse = await fetch(`${GO_API_URL}/user/agent/${agentId}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-User-ID": user?.id || "",
        },
      })

      if (!agentResponse.ok) {
        throw new Error(`Failed to get agent data: ${agentResponse.statusText}`)
      }

      const agentData = await agentResponse.json()

      const updatedData = {
        ...agentData,
        clients: status ? ["twitter"] : [],
      }

      const response = await fetch(
        `${GO_API_URL}/user/agent/${agentId}${status ? "" : "/stop"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user?.id || "",
          },
          body: JSON.stringify(updatedData),
        }
      )

      if (!response.ok) {
        throw new Error(
          `Failed to ${status ? "start" : "stop"} agent: ${response.statusText}`
        )
      }

      setAgentStatus((prev) => ({ ...prev, [agentId]: status }))

      toast({
        title: `Agent ${status ? "started" : "stopped"}`,
        description: `Agent has been ${status ? "started" : "stopped"} successfully.`,
      })
    } catch (error) {
      console.error(`Error ${status ? "starting" : "stopping"} agent:`, error)
      toast({
        title: `Error ${status ? "Starting" : "Stopping"} Agent`,
        description:
          error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      })
      // Reset status on error
      setAgentStatus((prev) => ({ ...prev, [agentId]: !status }))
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
      value={{ agentStatus, handleStatusChange, isLoading, user }}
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
