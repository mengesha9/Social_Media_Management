"use client"
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react"
import { useToast } from "@/hooks/use-toast"
import { apiService } from "@/lib/api"

// Define the type for the agent status lookup
type AgentStatusLookup = Record<string, boolean | null>

const AgentStatusContext = createContext<{
  agentStatus: AgentStatusLookup
  isLoading: string | "all" | null
  handleStatusChange: (agentId: string, status: boolean) => Promise<void>
}>({
  agentStatus: {},
  isLoading: null,
  handleStatusChange: async () => {},
})

export function AgentStatusProvider({
  agentIds,
  children,
}: {
  agentIds: string[]
  children: ReactNode
}) {
  const [isLoading, setIsLoading] = useState<"all" | string | null>("all")
  const [agentStatus, setAgentStatus] = useState<AgentStatusLookup>({})
  const { toast } = useToast()

  const handleStatusChange = async (agentId: string, status: boolean) => {
    setIsLoading(agentId)
    try {
      // Update the local state immediately for better UI responsiveness
      setAgentStatus((prev) => ({ ...prev, [agentId]: status }))

      if (status) {
        // Start agent - use the correct API method
        await apiService.userAgent.toggle(agentId)
      } else {
        // Stop agent - use the correct API method
        await apiService.userAgent.toggle(agentId)
      }

      // No need to update the state again as we already did it optimistically
    } catch (error) {
      console.error(`Error ${status ? "starting" : "stopping"} agent:`, error)
      // Revert the status change on error
      setAgentStatus((prev) => ({ ...prev, [agentId]: !status }))
      toast({
        title: `Error ${status ? "starting" : "stopping"} agent`,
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
      value={{ agentStatus, handleStatusChange, isLoading }}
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
