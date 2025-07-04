"use client"
import {
  AGENT_API_START_URL,
  AGENT_API_STATUS_URL,
  AGENT_API_STOP_URL,
} from "@/constants/api"
import { toast } from "@/utils/toast"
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
}

const AgentStatusContext = createContext<AgentStatusContextType>(
  {} as AgentStatusContextType
)

interface AgentStatusProviderProps {
  children: React.ReactNode
}

// type is local here b/c type changes on server, def should clean this up at some point
type AgentStatusReturn = string[]

export function AgentStatusProvider({ children }: AgentStatusProviderProps) {
  const [isLoading, setIsLoading] = useState<"all" | string[]>("all")
  const [agentStatus, setAgentStatus] = useState<AgentStatusReturn>([])
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const counterRef = useRef<number>(0)

  const fetchAgentStatus = async () => {
    // Create new AbortController for this request
    abortControllerRef.current = new AbortController()

    try {
      const res = await fetchWithAuthClient(`${AGENT_API_STATUS_URL}`, {
        signal: abortControllerRef.current.signal,
      })
      if (!res.ok) {
        counterRef.current++
        if (counterRef.current % 4 === 0) {
          toast({
            title: "Error fetching agent status",
            description: "Please try again later",
            variant: "destructive",
          })
        }
        return
      }
      const data = (await res.json()) as AgentStatusReturn
      console.log("data", data)

      // @ts-ignore
      if (data.success === false) {
        counterRef.current++
        if (counterRef.current % 4 === 0) {
          toast({
            title: "Error fetching agent status",
            description: "Please try again later",
            variant: "destructive",
          })
        }
        return
      }

      // Only update agent status if we're not in initial loading state
      // and preserve the status of agents that are currently being loaded
      if (isLoading !== "all") {
        setAgentStatus((prevStatus) => {
          // Get the list of agents currently being loaded
          const currentlyLoadingAgents = isLoading as string[]

          // Create a new status array that preserves the status of loading agents
          const newStatus = [...data]

          // For each agent that's currently being loaded, preserve its current status
          currentlyLoadingAgents.forEach((loadingAgentId) => {
            const wasRunningBefore = prevStatus.includes(loadingAgentId)
            const isRunningInNewData = data.includes(loadingAgentId)

            // If the agent was running before and is currently being loaded,
            // keep it in the running state regardless of what the API says
            if (wasRunningBefore && !isRunningInNewData) {
              if (!newStatus.includes(loadingAgentId)) {
                newStatus.push(loadingAgentId)
              }
            }
            // If the agent was not running before and is currently being loaded,
            // keep it in the stopped state regardless of what the API says
            else if (!wasRunningBefore && isRunningInNewData) {
              const index = newStatus.indexOf(loadingAgentId)
              if (index > -1) {
                newStatus.splice(index, 1)
              }
            }
          })

          return newStatus
        })
      } else {
        // Initial load - set the data directly
        setAgentStatus(data)
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        // Ignore abort errors
        return
      }
      counterRef.current++
      if (counterRef.current % 4 === 0) {
        toast({
          title: "Error fetching agent status",
          description: "Please try again later",
          variant: "destructive",
        })
      }
    } finally {
      // Only set loading to empty array if we're not in initial "all" state
      if (isLoading === "all") {
        setIsLoading([])
      }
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
    if (isLoading === "all") return
    setIsLoading((prev) => [...(prev as string[]), agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_API_START_URL(agentId), {
        method: "POST",
      })
      if (res.status !== 200) {
        const resText = await res.text()
        if (resText.includes("ACCOUNT_BLOCKED")) {
          toast({
            title: "Error starting agent",
            description: "This account has been blocked by Twitter",
            variant: "destructive",
          })
          return
        }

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
      toast({
        title: "Error starting agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading((prev) => (prev as string[]).filter((id) => id !== agentId))
    }
  }

  const handleStopAgent = async (agentId: string) => {
    if (isLoading === "all") return
    setIsLoading((prev) => [...(prev as string[]), agentId])
    try {
      const res = await fetchWithAuthClient(AGENT_API_STOP_URL(agentId), {
        method: "POST",
      })

      if (res.status !== 200) {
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
        (prev as string[]).filter((id) => id !== agentId)
      )
    } catch (error) {
      toast({
        title: "Error stopping agent",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading((prev) => (prev as string[]).filter((id) => id !== agentId))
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
