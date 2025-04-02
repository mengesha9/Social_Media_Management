"use client"
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useRef,
  useCallback,
} from "react"
import { toast } from "./use-toast"
import { AgentAction, DirectAgentAction } from "@/lib/types/agent"
import { createClient } from "@/lib/utils/supabase/client"
import { apiService } from "@/lib/api"
import { rejectAgentAction } from "@/lib/database/agents/rejectAgentAction"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import {
  AgentDataForAnalytics,
  AnalyticsPageInitialData,
} from "@/lib/database/agents/getAgentData"
import { setAgentApprovalSettings } from "@/lib/database/agents/setAgentApprovalSettings"

export interface AgentActivityFiltersType {
  actionType: ("like" | "reply" | "post" | "repost")[]
  approvedStates: ("approved" | "rejected" | "pending")[]
  dateRange: {
    from: Date | undefined
    to: Date | undefined
  }
}

type AgentApprovalSettings = {
  requiresPostApproval: boolean
  requiresReplyApproval: boolean
  requiresRepostApproval: boolean
  requiresLikeApproval: boolean
}

interface AgentAnalyticsContextType {
  agentData: AgentDataForAnalytics
  agentActions: AgentAction[]
  agentStatus: AgentStatus
  handleUpdateAgentApprovalSettings: (
    settings: AgentApprovalSettings
  ) => Promise<void>
  handleApproveItem: (actionId: string) => Promise<void>
  handleRejectItem: (actionId: string, reason: string) => Promise<void>
  handleStartAgent: () => Promise<void>
  handleStopAgent: () => Promise<void>
  filters: AgentActivityFiltersType
  selectedPeriod: string
  setSelectedPeriod: (period: string) => void
  earliestActionDate: Date | undefined
  latestActionDate: Date | undefined
  handleFiltersChange: (filters: AgentActivityFiltersType) => Promise<void>
  areFiltersLoading: boolean
  handleBottomScroll: () => Promise<void>
  hasMore: boolean
  isMoreLoading: boolean
  newActionId: string | null
  newActionHeight: number | null
  setNewActionHeight: (height: number) => void
  user: Omit<UserInfo, "agents">
}

const AgentAnalyticsContext = createContext<
  AgentAnalyticsContextType | undefined
>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
  initialAgentData: AnalyticsPageInitialData
  earliestActionDate: Date | undefined
  latestActionDate: Date | undefined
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
    rejectionReason: payload.new.rejection_reason || null,
  }
}

export function AgentAnalyticsProvider({
  children,
  id,
  initialAgentData,
  earliestActionDate,
  latestActionDate,
}: AgentAnalyticsProviderProps) {
  const supabase = createClient()

  const [agentStatus, setAgentStatus] = useState<boolean | "loading" | null>(
    "loading"
  )
  const [areFiltersLoading, setAreFiltersLoading] = useState(false)
  const [agentActions, setAgentActions] = useState<AgentAction[]>(
    initialAgentData!.agent!.actions
  )
  const [agentData, setAgentData] = useState<AgentDataForAnalytics>(
    initialAgentData!.agent!
  )
  const [latestActionDateState, setLatestActionDateState] = useState<
    Date | undefined
  >(latestActionDate)
  const [filters, setFilters] = useState<AgentActivityFiltersType>({
    actionType: ["like", "reply", "post", "repost"], // Default to showing all
    approvedStates: ["approved", "rejected", "pending"], // Default to showing all
    dateRange: {
      from: undefined,
      to: undefined,
    }, // Default to showing all
  })
  const [user, setUser] = useState<Omit<UserInfo, "agents">>(
    initialAgentData!.user
  )

  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(
    initialAgentData!.agent!.actions.length >= 100
  )
  const [isMoreLoading, setIsMoreLoading] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState("1mo")
  const [newActionId, setNewActionId] = useState<string | null>(null)
  const [newActionHeight, setNewActionHeight] = useState<number | null>(null)

  const fetchDebounceRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parsePayload(payload)
    if (agentActions.length >= 100) {
      setNewActionId(parsedPayload.id)
      setAgentActions((prev) => [parsedPayload, ...prev.slice(0, -1)])
    } else {
      setNewActionId(parsedPayload.id)
      setAgentActions((prev) => [parsedPayload, ...prev])
    }
    if (
      !latestActionDateState ||
      parsedPayload.createdAt > latestActionDateState
    ) {
      setLatestActionDateState(parsedPayload.createdAt)
    }
    setTimeout(() => {
      setNewActionId(null)
    }, 1000)
  }, [])

  const handleRealtimeUpdate = useCallback((payload: RealtimePayload) => {
    console.log("UPDATE", payload)
    setAgentActions((prev) => {
      const index = prev.findIndex((action) => action.id === payload.new.id)
      const parsedPayload = parsePayload(payload)
      if (
        !latestActionDateState ||
        parsedPayload.createdAt > latestActionDateState
      ) {
        setLatestActionDateState(parsedPayload.createdAt)
      }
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

  const handleRejectItem = async (actionId: string, reason: string) => {
    try {
      const res = await rejectAgentAction(actionId, reason)
      if (!res.success) {
        toast({
          title: "Error",
          description: res.error,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to reject item",
        variant: "destructive",
      })
      console.error("Failed to reject item", error)
    }
  }

  const handleStartAgent = async () => {
    setAgentStatus("loading")

    try {
      await apiService.userAgent.start(id, user.id)
      setAgentStatus(true)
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

  const handleStopAgent = async () => {
    setAgentStatus("loading")
    try {
      await apiService.userAgent.stop(id, user.id)
      setAgentStatus(false)
    } catch (error) {
      setAgentStatus(null)
      toast({
        title: "Error",
        description: "Failed to toggle agent status",
        variant: "destructive",
      })
    }
  }
  const fetchNewActions = async (
    newFilters: AgentActivityFiltersType,
    newPage: number
  ) => {
    try {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      abortControllerRef.current = new AbortController()

      const res = await fetch(
        `/api/analytics?agentId=${id}&filters=${JSON.stringify(newFilters)}&page=${newPage}`,
        {
          signal: abortControllerRef.current.signal,
        }
      )
      if (!res.ok) {
        if (abortControllerRef.current?.signal.aborted) {
          return
        }

        toast({
          title: "Error",
          description: "Failed to fetch new actions",
          variant: "destructive",
        })
        console.error("Failed to fetch new actions", res)
        return
      }
      const json = await res.json()
      setPage(newPage)
      if (newPage > 1) {
        setAgentActions((prev) => [...prev, ...json])
      } else {
        setAgentActions(json)
      }
      setHasMore(json.length >= 100)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch new actions",
        variant: "destructive",
      })
      console.error("Failed to fetch new actions", error)
    }
  }

  const handleFiltersChange = async (newFilters: AgentActivityFiltersType) => {
    setFilters(newFilters)
    setAreFiltersLoading(true)

    if (fetchDebounceRef.current) {
      clearTimeout(fetchDebounceRef.current)
    }

    fetchDebounceRef.current = setTimeout(async () => {
      await fetchNewActions(newFilters, 1)
      setAreFiltersLoading(false)
    }, 1000)
  }

  const handleBottomScroll = async () => {
    setIsMoreLoading(true)
    await fetchNewActions(filters, page + 1)
    setIsMoreLoading(false)
  }

  const handleUpdateAgentApprovalSettings = async (
    settings: AgentApprovalSettings
  ) => {
    try {
      await setAgentApprovalSettings(id, settings)
      toast({
        title: "Success",
        description: "Agent approval settings updated",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update agent approval settings",
        variant: "destructive",
      })
      console.error("Failed to update agent approval settings", error)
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
        earliestActionDate: earliestActionDate,
        latestActionDate: latestActionDateState,
        handleUpdateAgentApprovalSettings,
        agentData,
        agentActions,
        agentStatus,
        handleApproveItem,
        handleRejectItem,
        handleStartAgent,
        handleStopAgent,
        filters,
        selectedPeriod,
        setSelectedPeriod,
        handleFiltersChange,
        areFiltersLoading,
        handleBottomScroll,
        hasMore,
        isMoreLoading,
        newActionId,
        newActionHeight,
        setNewActionHeight,
        user,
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
