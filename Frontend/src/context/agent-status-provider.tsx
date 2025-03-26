"use client"
import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import React, { createContext, useContext, useEffect, useState } from "react"
import { apiService } from "@/lib/api"
import { UserAgentUpdateRequest } from "@/lib/api/types"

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
    if (Array.isArray(agentIdsToFetch) && agentIdsToFetch.length === 0) {
      setIsLoading(null)
      setAgentStatus({})
      return
    }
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

      const data = await apiService.userAgent.getStatus(queryParam)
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
      // Get the agent data
      const response = await apiService.userAgent.getById(
        agentId,
        user?.id || ""
      )

      // The response might not have the expected structure
      // We need to extract the agent data from the response
      const agentData = response.data || response

      // Ensure all required fields are present for UserAgentUpdateRequest
      const updatedData: UserAgentUpdateRequest = {
        name: agentData.name || "",
        bio: agentData.bio || [],
        system: agentData.system || "",
        lore: agentData.lore || [],
        postExamples: agentData.postExamples || [],
        messageExamples: agentData.messageExamples || [[]],
        adjectives: agentData.adjectives || [],
        knowledge: agentData.knowledge || [],
        topics: agentData.topics || [],
        style: agentData.style || { all: [], chat: [], post: [] },
        modelProvider: agentData.modelProvider || "together",
        settings: {
          model: agentData.settings?.model || "claude-3-sonnet-20240229",
          POST_INTERVAL_MIN: agentData.settings?.POST_INTERVAL_MIN || "20",
          POST_INTERVAL_MAX: agentData.settings?.POST_INTERVAL_MAX || "80",
          TWITTER_USERNAME: agentData.settings?.TWITTER_USERNAME || "",
          TWITTER_PASSWORD: agentData.settings?.TWITTER_PASSWORD || "",
          TWITTER_EMAIL: agentData.settings?.TWITTER_EMAIL || "",
          TWITTER_DRY_RUN: "false",
        },
        clients: status ? ["twitter"] : [],
        plugins: agentData.plugins || [],
        linkedin: agentData.linkedin || "",
        website: agentData.website || "",
      }

      console.log("Updated data:", updatedData)

      // Update the agent
      await apiService.userAgent.update(agentId, updatedData, user?.id || "")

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
  if (context === undefined) {
    throw new Error("useAgentStatus must be used within an AgentStatusProvider")
  }
  return context
}
