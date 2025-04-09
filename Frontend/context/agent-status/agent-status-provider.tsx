"use client"
import {
  AGENT_API_START_URL,
  AGENT_API_STATUS_URL,
  AGENT_API_STOP_URL,
} from "@/constants/api"
import { useToast } from "@/hooks/use-toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"

interface AgentStatusContextType {
  agentStatus: AgentStatusReturn
  handleStartAgent: (agentId: string) => Promise<void>
  handleStopAgent: (agentId: string) => Promise<void>
  isLoading: "all" | string[]
  handleUserChangedAgentList: () => Promise<void>
  userId: string
}

const AgentStatusContext = createContext<AgentStatusContextType>(
  {} as AgentStatusContextType
)

interface AgentStatusProviderProps {
  children: React.ReactNode
  userId: string
}

// type is local here b/c type changes on server, def should clean this up at some point
type AgentStatusReturn = string[]

export function AgentStatusProvider({
  children,
  userId,
}: AgentStatusProviderProps) {
  const [isLoading, setIsLoading] = useState<"all" | string[]>("all")
  const [agentStatus, setAgentStatus] = useState<AgentStatusReturn>([])
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const { toast } = useToast()

  const fetchAgentStatus = async () => {
    // Create new AbortController for this request
    abortControllerRef.current = new AbortController()

    try {
      const res = await fetchWithAuthClient(
        `${AGENT_API_STATUS_URL}?userId=${userId}`,
        { signal: abortControllerRef.current.signal }
      )
      if (!res.ok) {
        console.error("Error fetching agent status", res)
        toast({
          title: "Error fetching agent status",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      const data = (await res.json()) as AgentStatusReturn
      setAgentStatus(data)
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        // Ignore abort errors
        return
      }
      console.error("Error fetching agent status:", error)
      toast({
        title: "Error fetching agent status",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading([])
    }
  }

  // get agent status every 15 seconds
  useEffect(() => {
    fetchAgentStatus()
    intervalRef.current = setInterval(() => {
      fetchAgentStatus()
    }, 15000)
    return () => {
      clearInterval(intervalRef.current!)
      abortControllerRef.current?.abort()
    }
  }, [])

  const handleStartAgent = async (agentId: string) => {
    setIsLoading((prev) => [...(prev as string[]), agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_API_START_URL(agentId), {
        method: "POST",
      })
      if (res.status !== 200) {
        console.error("Error starting agent", res)
        toast({
          title: "Error starting agent",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Agent started",
        description: "Agent started successfully",
      })
      setAgentStatus((prev) => [...prev, agentId])
    } catch (error) {
      console.error("Error starting agent:", error)
      toast({
        title: "Error starting agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading((prev) =>
        prev ? (prev as string[]).filter((id) => id !== agentId) : []
      )
    }
  }

  const handleStopAgent = async (agentId: string) => {
    setIsLoading((prev) => [...(prev as string[]), agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_API_STOP_URL(agentId), {
        method: "POST",
      })

      if (res.status !== 200) {
        console.error("Error stopping agent", res)
        toast({
          title: "Error stopping agent",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Agent stopped",
        description: "Agent stopped successfully",
      })
      setAgentStatus((prev) =>
        prev ? (prev as string[]).filter((id) => id !== agentId) : []
      )
    } catch (error) {
      console.error("Error stopping agent:", error)
      toast({
        title: "Error stopping agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading((prev) =>
        prev ? (prev as string[]).filter((id) => id !== agentId) : []
      )
    }
  }

  const handleUserChangedAgentList = async () => {
    // Abort any existing request
    abortControllerRef.current?.abort()
    // Clear any existing timeout
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    // Fetch immediately
    await fetchAgentStatus()
    // Set up a new interval
    intervalRef.current = setInterval(() => {
      fetchAgentStatus()
    }, 15000)
  }

  return (
    <AgentStatusContext.Provider
      value={{
        agentStatus,
        handleStartAgent,
        handleStopAgent,
        isLoading,
        handleUserChangedAgentList,
        userId,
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
