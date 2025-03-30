"use client"
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from "react"
import { toast } from "./use-toast"
import {
  AgentAction,
  AgentDataNoStatus,
  DirectAgentAction,
} from "@/lib/types/agent"
import { createClient } from "@/lib/utils/supabase/client"
import { apiService } from "@/lib/api"

interface AgentActivityFiltersType {
  actionType: string[]
}

interface AgentAnalyticsContextType {
  agentData: AgentDataNoStatus
  agentActions: AgentAction[]
  agentStatus: AgentStatus
  handleApproveItem: (actionId: string) => Promise<void>
  handleRejectItem: (actionId: string) => Promise<void>
  handleToggleAgentStatus: () => Promise<void>
  filters: AgentActivityFiltersType
  setFilters: (filters: AgentActivityFiltersType) => void
  selectedPeriod: string
  setSelectedPeriod: (period: string) => void
}

const AgentAnalyticsContext = createContext<
  AgentAnalyticsContextType | undefined
>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
  initialAgentData: AgentDataNoStatus
  initialAgentActions: AgentAction[]
}

type AgentStatus = boolean | "loading" | null

interface RealtimePayload {
  commit_timestamp: string
  errors: Array<{
    message: string
    details?: string
    hint?: string
    code?: string
  }> | null
  eventType: "INSERT" | "UPDATE"
  new: DirectAgentAction
  old: {
    id: string
  }
  schema: string
  table: string
}

const parsePayload = (payload: RealtimePayload): AgentAction => {
  return {
    id: payload.new.id,
    createdAt: new Date(payload.new.created_at + "Z"),
    updatedAt: new Date(payload.new.updated_at + "Z"),
    type: payload.new.type,
    data: payload.new.data,
    client: payload.new.client,
    agentId: payload.new.agent_id,
    status: payload.new.status,
  }
}

export function AgentAnalyticsProvider({
  children,
  id,
  initialAgentData,
  initialAgentActions,
}: AgentAnalyticsProviderProps) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [agentData, setAgentData] = useState(initialAgentData)
  const [agentStatus, setAgentStatus] = useState<boolean | "loading" | null>(
    "loading"
  )
  const [agentActions, setAgentActions] =
    useState<AgentAction[]>(initialAgentActions)
  const supabase = createClient()

  const [filters, setFilters] = useState<AgentActivityFiltersType>({
    actionType: ["like", "reply", "post", "retweet"], // Default to showing all
  })

  const [selectedPeriod, setSelectedPeriod] = useState("1mo")

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parsePayload(payload)
    console.log("INSERT", parsedPayload)
    setAgentActions((prev) => [parsedPayload, ...prev])
  }, [])

  const handleRealtimeUpdate = useCallback((payload: RealtimePayload) => {
    console.log("UPDATE", payload)
    setAgentActions((prev) => {
      const index = prev.findIndex((action) => action.id === payload.new.id)
      const parsedPayload = parsePayload(payload)
      if (index !== -1) {
        const updatedActions = [...prev]
        updatedActions[index] = parsedPayload
        return updatedActions
      } else {
        console.log("Action not found, adding it anyways", parsedPayload)
        return [parsedPayload, ...prev]
      }
    })
  }, [])

  const handleApproveItem = async (actionId: string) => {
    try {
      await apiService.tweets.pending.approve(actionId)
      toast({
        title: "Success",
        description: "Item approved",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to approve item",
        variant: "destructive",
      })
      console.error("Failed to approve item", error)
    }
  }

  const handleRejectItem = async (actionId: string) => {
    try {
      await apiService.tweets.pending.reject(actionId)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to reject item",
        variant: "destructive",
      })
      console.error("Failed to reject item", error)
    }
  }

  const handleToggleAgentStatus = async () => {
    setAgentStatus("loading")
    try {
      const data = await apiService.userAgent.toggle(id)
      setAgentStatus(data[id])
    } catch (error) {
      setAgentStatus(null)
      toast({
        title: "Error",
        description: "Failed to toggle agent status",
        variant: "destructive",
      })
      console.error("Failed to toggle agent status", error)
    }
  }

  useEffect(() => {
    const channel = supabase
      .channel(`agent-actions-${id}`)
      .on(
        // @ts-expect-error - Supabase realtime API types issue
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "actions",
          filter: `agent_id=eq.${id}`,
        },
        (payload: RealtimePayload) => handleRealtimeInsert(payload)
      )
      .on(
        // @ts-expect-error - Supabase realtime API types issue
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "actions",
          filter: `agent_id=eq.${id}`,
        },
        (payload: RealtimePayload) => handleRealtimeUpdate(payload)
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [id, supabase, handleRealtimeInsert, handleRealtimeUpdate])

  useEffect(() => {
    const fetchAgentStatus = async () => {
      setAgentStatus("loading")
      try {
        const data = await apiService.userAgent.getStatus(id)
        setAgentStatus(data[id])
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to fetch agent status",
          variant: "destructive",
        })
        console.error("Error fetching agent status", error)
        setAgentStatus(null)
      }
    }

    fetchAgentStatus()

    const interval = setInterval(fetchAgentStatus, 30000)

    return () => clearInterval(interval)
  }, [id, supabase])

  return (
    <AgentAnalyticsContext.Provider
      value={{
        agentData,
        agentActions,
        agentStatus,
        handleApproveItem,
        handleRejectItem,
        handleToggleAgentStatus,
        filters,
        setFilters,
        selectedPeriod,
        setSelectedPeriod,
      }}
    >
      {children}
    </AgentAnalyticsContext.Provider>
  )
}

export function useAgentAnalytics() {
  const context = useContext(AgentAnalyticsContext)
  if (context === undefined) {
    throw new Error(
      "useAgentAnalytics must be used within an AgentAnalyticsProvider"
    )
  }
  return context
}
