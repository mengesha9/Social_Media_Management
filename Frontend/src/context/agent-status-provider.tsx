"use client"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react"
import { useToast } from "@/hooks/use-toast"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { apiService } from "@/lib/api"

const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

interface AgentStatusContextType {
  agentStatus: Record<string, boolean>
  handleStartAgent: (agentId: string) => Promise<void>
  handleStopAgent: (agentId: string) => Promise<void>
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

  const handleStartAgent = async (agentId: string) => {
    setIsLoading(agentId)
    try {
      await apiService.userAgent.start(agentId, user?.id || "")
      toast({
        title: "Agent started",
        description: "Agent started successfully",
      })
      setAgentStatus((prev) => ({ ...prev, [agentId]: true }))
    } catch (error) {
      console.error("Error starting agent:", error)
      toast({
        title: "Error starting agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  const handleStopAgent = async (agentId: string) => {
    setIsLoading(agentId)
    try {
      await apiService.userAgent.stop(agentId, user?.id || "")
      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })
      setAgentStatus((prev) => ({ ...prev, [agentId]: false }))
    } catch (error) {
      console.error("Error stopping agent:", error)
      toast({
        title: "Error stopping agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  useEffect(() => {
    const abortController = new AbortController()

    const fetchAgentStatus = async () => {
      if (agentIds.length === 0) {
        setIsLoading(null)
        setAgentStatus({})
        return
      }
      setIsLoading("all")
      try {
        console.log("Fetching status for agent IDs:", agentIds.join(","))

        if (agentIds.length === 0) {
          console.warn("No agent IDs to fetch status for")
          setAgentStatus({})
          return
        }

        const data = await apiService.userAgent.getStatus(agentIds.join(","))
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

    fetchAgentStatus()

    return () => {
      abortController.abort()
    }
  }, [agentIds, toast])

  return (
    <AgentStatusContext.Provider
      value={{
        agentStatus,
        handleStartAgent,
        handleStopAgent,
        isLoading,
        user,
      }}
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
