"use client"
import { AGENT_ACTION_APPROVE_URL } from "@/constants/api"
import { useToast } from "@/hooks/use-toast"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { createClient } from "@/lib/supabase/client"
import { rejectAgentAction } from "@/mutations/agent/rejectAgentAction"
import { updateAgentBehaviorLimits } from "@/mutations/agent/updateAgentBehaviorLimits"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"
import {
  ActionApprovalStates,
  ActionInfo,
  ActionType,
  FullAgentInfo,
} from "@/types/agent"
import { UserInfo } from "@/types/user"
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { DateRange } from "react-day-picker"
import { z } from "zod"

export type TimeFilter = "7day" | "14day" | "30day"

export interface AgentActivityFiltersType {
  actionType: ActionType[]
  approvedStates: ActionApprovalStates[]
  dateRange: {
    from: Date | undefined
    to: Date | undefined
  }
}

interface AgentAnalyticsContextType {
  agentData: FullAgentInfo
  agentActions: ActionInfo[]
  handleUpdateAgentApprovalSettings: (
    settings: z.infer<typeof agentSettingsSchema>
  ) => Promise<{ data: boolean | null; error: string | null }>
  handleApproveItem: (
    actionId: string,
    postAt: Date | "instant" | "auto"
  ) => Promise<void>
  handleRejectItem: (actionId: string, reason: string) => Promise<void>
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
  activityFilter: "approved" | "rejected" | "pending" | null
  handleActivityFilterChange: (
    filter: "approved" | "rejected" | "pending"
  ) => void
  activityDateRange: DateRange | undefined
  setActivityDateRange: (dateRange: DateRange) => void
}

const AgentAnalyticsContext = createContext<
  AgentAnalyticsContextType | undefined
>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
  initialAgentData: FullAgentInfo
  earliestActionDate: Date | undefined
  latestActionDate: Date | undefined
  user: UserInfo
}

type DirectActionInfo = ActionInfo & {
  created_at: string
  updated_at: string
  agent_id: string
  rejection_reason: string | null
}

interface RealtimePayload {
  commit_timestamp: string
  errors: Array<{
    message: string
    details?: string
    hint?: string
    code?: string
  }> | null
  eventType: "INSERT" | "UPDATE"
  new: DirectActionInfo
  old: {
    id: string
  }
  schema: string
  table: string
}

const parsePayload = (payload: RealtimePayload) => {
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
  user,
  earliestActionDate,
  latestActionDate,
}: AgentAnalyticsProviderProps) {
  const supabase = createClient()
  const { toast } = useToast()
  const [areFiltersLoading, setAreFiltersLoading] = useState(false)
  const [agentActions, setAgentActions] = useState<ActionInfo[]>(
    initialAgentData.actions
  )
  const [agentData, setAgentData] = useState<FullAgentInfo>(initialAgentData)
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

  const [activityFilter, setActivityFilter] = useState<
    "approved" | "rejected" | "pending" | null
  >(null)
  const [activityDateRange, setActivityDateRange] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  })

  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(initialAgentData.actions.length >= 100)
  const [isMoreLoading, setIsMoreLoading] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState("1mo")
  const [newActionId, setNewActionId] = useState<string | null>(null)
  const [newActionHeight, setNewActionHeight] = useState<number | null>(null)

  const fetchDebounceRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const handleActivityFilterChange = (
    filter: "approved" | "rejected" | "pending"
  ) => {
    setActivityFilter((prev) => {
      if (prev === filter) {
        return null
      }
      return filter
    })
  }

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parsePayload(payload)
    if (agentActions.length >= 100) {
      setNewActionId(parsedPayload.id)
      setAgentActions((prev: any) => [parsedPayload, ...prev.slice(0, -1)])
    } else {
      setNewActionId(parsedPayload.id)
      setAgentActions((prev: any) => [parsedPayload, ...prev])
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
    setAgentActions((prev: any) => {
      const index = prev.findIndex(
        (action: any) => action.id === payload.new.id
      )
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
        return [parsedPayload, ...prev]
      }
    })
  }, [])

  const handleApproveItem = async (
    actionId: string,
    postAt: Date | "instant" | "auto"
  ) => {
    try {
      const res = await fetchWithAuthClient(
        AGENT_ACTION_APPROVE_URL(actionId),
        {
          method: "POST",
          body: JSON.stringify({ time: postAt }),
        }
      )
      if (!res.ok) {
        toast({
          title: "Error",
          description: "Failed to approve item",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Item approved",
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to approve item",
        variant: "destructive",
      })
    }
  }

  const handleRejectItem = async (actionId: string, reason: string) => {
    try {
      const { error } = await rejectAgentAction(actionId, reason)
      if (error) {
        toast({
          title: "Error",
          description: error,
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Success",
        description: "Item rejected",
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to reject item",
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
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to fetch new actions",
        variant: "destructive",
      })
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
    settings: z.infer<typeof agentSettingsSchema>
  ) => {
    const { error } = await updateAgentBehaviorLimits(id, settings)
    if (error) {
      return { data: null, error }
    }
    setAgentData((prev) => ({
      ...prev,
      agentBehaviorLimits: {
        id: prev.agentBehaviorLimits.id,
        agentId: prev.agentBehaviorLimits.agentId,
        ...settings,
      },
    }))
    return { data: true, error: null }
  }

  useEffect(() => {
    const channel = supabase
      .channel(`agent-actions-${id}`)
      .on(
        // @ts-expect-error Supabase realtime API typing issue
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
        // @ts-expect-error Supabase realtime API typing issue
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

  return (
    <AgentAnalyticsContext.Provider
      value={{
        earliestActionDate: earliestActionDate,
        latestActionDate: latestActionDateState,
        handleUpdateAgentApprovalSettings,
        agentData,
        agentActions,

        handleApproveItem,
        handleRejectItem,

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

        activityFilter,
        handleActivityFilterChange,
        activityDateRange,
        setActivityDateRange,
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
