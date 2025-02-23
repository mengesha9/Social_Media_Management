"use client"
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react"
import { toast, useToast } from "./use-toast"
import {
  AgentAction,
  AgentDataNoStatus,
  DirectAgentAction,
} from "@/lib/types/agent"
import { createClient } from "@/lib/utils/supabase/client"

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
  errors: any[] | null
  eventType: "INSERT" | "UPDATE"
  new: DirectAgentAction
  old: {
    id: string
  }
  schema: string
  table: string
}

const BASE_URL = "http://localhost:8080"

export function AgentAnalyticsProvider({
  children,
  id,
  initialAgentData,
  initialAgentActions,
}: AgentAnalyticsProviderProps) {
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

  const handleRealtimeInsert = (payload: RealtimePayload) => {
    const payloadWithParsedDate = {
      ...payload.new,
      agentId: payload.new.agent_id,
      updatedAt: new Date(new Date(payload.new.updated_at).getTime() - 10000),
      createdAt: new Date(new Date(payload.new.created_at).getTime() - 10000),
    }
    console.log("INSERT", payloadWithParsedDate)
    setAgentActions((prev) => [...prev, payloadWithParsedDate])
  }

  const handleRealtimeUpdate = (payload: RealtimePayload) => {
    setAgentActions((prev) => {
      const index = prev.findIndex((action) => action.id === payload.new.id)
      const payloadWithParsedDate = {
        ...payload.new,
        agentId: payload.new.agent_id,
        updatedAt: new Date(new Date(payload.new.updated_at).getTime() - 10000),
        createdAt: new Date(new Date(payload.new.created_at).getTime() - 10000),
      }
      console.log("UPDATE", payloadWithParsedDate)
      if (index !== -1) {
        const updatedActions = [...prev]
        updatedActions[index] = payloadWithParsedDate
        return updatedActions
      } else {
        console.log("Action not found, adding it anyways", payload.new)
        return [...prev, payloadWithParsedDate]
      }
    })
  }

  const handleApproveItem = async (actionId: string) => {
    const res = await fetch(`${BASE_URL}/tweets/pending/${actionId}/approve`, {
      method: "POST",
    })

    if (!res.ok) {
      toast({
        title: "Error",
        description: "Failed to approve item",
        variant: "destructive",
      })
      console.error("Failed to approve item", res.statusText)
      return
    }
  }

  const handleRejectItem = async (actionId: string) => {
    console.log("Reject item", actionId)
  }

  const handleToggleAgentStatus = async () => {
    setAgentStatus("loading")
    try {
      const res = await fetch(`${BASE_URL}/user/agent/${id}/toggle`, {
        method: "POST",
      })

      if (!res.ok) {
        setAgentStatus(null)
        toast({
          title: "Error",
          description: "Failed to toggle agent status",
          variant: "destructive",
        })
        console.error("Failed to toggle agent status", res.statusText)
        return
      }

      const data = await res.json()
      setAgentStatus(data[id])
    } catch (error) {
      setAgentStatus(null)
      toast({
        title: "Error",
        description: "Failed to toggle agent status",
        variant: "destructive",
      })
    }
  }

  useEffect(() => {
    const channel = supabase
      .channel(`agent-actions-${id}`)
      .on(
        // @ts-ignore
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
        // @ts-ignore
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
  }, [id])

  useEffect(() => {
    const fetchAgentStatus = async () => {
      setAgentStatus("loading")
      try {
        const res = await fetch(`${BASE_URL}/user/agents/status?agentIds=${id}`)
        const data = await res.json()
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
  }, [id])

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
