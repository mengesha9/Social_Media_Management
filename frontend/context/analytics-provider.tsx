"use client"
import { AGENT_ACTION_APPROVE_URL, AGENT_ACTION_CANCEL_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { createClient } from "@/lib/supabase/client"
import { rejectAgentAction } from "@/mutations/agent/rejectAgentAction"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { ActionApprovalStates, ActionInfo, FullAgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { TwitterAction } from "@squib/db"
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

export type TimeFilter = "7day" | "14day" | "30day"

export interface AgentActivityFiltersType {
  status: ActionApprovalStates[]
  startDate: Date | undefined
  endDate: Date | undefined
}

export type AgentActionsHasMore = {
  All: boolean
  Posts: boolean
  Replies: boolean
  Interactions: boolean
}

interface AgentAnalyticsContextType {
  activeTab: Tabs
  setActiveTab: (tab: Tabs) => void
  agentData: FullAgentInfo
  agentActions: AgentActionsType

  handleApproveItem: (actionId: string, postAt: Date | "instant" | "auto") => Promise<void>
  handleCancelPendingAction: (actionId: string) => Promise<void>
  handleRejectItem: (actionId: string, reason: string) => Promise<void>
  handleUpdateActionContent: (
    actionId: string,
    content: string,
    actionType: "post" | "reply" | "quote",
  ) => Promise<void>
  filters: AgentActivityFiltersType
  selectedPeriod: string
  setSelectedPeriod: (period: string) => void
  handleFiltersChange: (filters: AgentActivityFiltersType) => Promise<void>
  areFiltersLoading: boolean
  handleBottomScroll: () => Promise<void>
  hasMore: AgentActionsHasMore
  isMoreLoading: boolean
  newActionId: string | null
  newActionHeight: number | null
  setNewActionHeight: (height: number) => void
  user: Omit<UserInfo, "agents">
  activityFilter: "approved" | "rejected" | "pending" | null
  handleActivityFilterChange: (filter: "approved" | "rejected" | "pending") => void
  activityDateRange: DateRange | undefined
  setActivityDateRange: (dateRange: DateRange) => void
  sort: SortType
  handleSortChange: (sort: SortType) => void
}

const AgentAnalyticsContext = createContext<AgentAnalyticsContextType | undefined>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
  initialAgentData: FullAgentInfo
  initialActions: AgentActionsType
  user: UserInfo
}

type DirectActionInfo = ActionInfo & {
  created_at: string
  updated_at: string
  agent_id: string
  rejection_reason: string | null
  post_at: string | null
}

export type AgentActionsType = {
  All: ActionInfo[]
  Posts: ActionInfo[]
  Replies: ActionInfo[]
  Interactions: ActionInfo[]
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
    postAt: payload.new.post_at ? new Date(payload.new.post_at + "Z") : null,
  }
}

export const tabs = ["All", "Posts", "Replies", "Interactions", "Permissions"] as const
export type Tabs = (typeof tabs)[number]

export type SortType = {
  currentSortingRule: "updatedAt" | "createdAt" | "postAt"
  updatedAt: "asc" | "desc"
  createdAt: "asc" | "desc"
  postAt: "asc" | "desc"
}

export function AgentAnalyticsProvider({
  children,
  id,
  initialAgentData,
  initialActions,
  user,
}: AgentAnalyticsProviderProps) {
  const supabase = createClient()
  const [areFiltersLoading, setAreFiltersLoading] = useState(false)
  const [sort, setSort] = useState<SortType>({
    currentSortingRule: "createdAt",
    updatedAt: "desc",
    createdAt: "desc",
    postAt: "desc",
  })
  const [agentActions, setAgentActions] = useState<AgentActionsType>(initialActions)
  const [agentData, setAgentData] = useState<FullAgentInfo>(initialAgentData)
  const [filters, setFilters] = useState<AgentActivityFiltersType>({
    status: ["approved", "rejected", "pending", "scheduled"], // Default to showing all
    startDate: undefined,
    endDate: undefined,
  })

  const [activeTab, setActiveTab] = useState<Tabs>("All")

  const [activityFilter, setActivityFilter] = useState<"approved" | "rejected" | "pending" | null>(
    null,
  )
  const [activityDateRange, setActivityDateRange] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  })

  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState<AgentActionsHasMore>({
    All: initialActions.All.length >= 50,
    Posts: initialActions.Posts.length >= 50,
    Replies: initialActions.Replies.length >= 50,
    Interactions: initialActions.Interactions.length >= 50,
  })
  const [isMoreLoading, setIsMoreLoading] = useState(false)
  const [selectedPeriod, setSelectedPeriod] = useState("1mo")
  const [newActionId, setNewActionId] = useState<string | null>(null)
  const [newActionHeight, setNewActionHeight] = useState<number | null>(null)

  const fetchDebounceRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const handleActivityFilterChange = (filter: "approved" | "rejected" | "pending") => {
    setActivityFilter((prev) => {
      if (prev === filter) {
        return null
      }
      return filter
    })
  }

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parsePayload(payload)
    const oldActions = { ...agentActions }

    switch (parsedPayload.type) {
      case "post":
        if (oldActions.Posts.length >= 50) {
          oldActions.Posts.unshift(parsedPayload)
          oldActions.Posts.pop()
        } else {
          oldActions.Posts.unshift(parsedPayload)
        }
        break
      case "reply":
        if (oldActions.Replies.length >= 50) {
          oldActions.Replies.unshift(parsedPayload)
          oldActions.Replies.pop()
        } else {
          oldActions.Replies.unshift(parsedPayload)
        }
        break
      case "like":
      case "repost":
        if (oldActions.Interactions.length >= 50) {
          oldActions.Interactions.unshift(parsedPayload)
          oldActions.Interactions.pop()
        } else {
          oldActions.Interactions.unshift(parsedPayload)
        }
        break
    }

    if (oldActions.All.length >= 50) {
      oldActions.All.unshift(parsedPayload)
      oldActions.All.pop()
    } else {
      oldActions.All.unshift(parsedPayload)
    }

    setAgentActions(oldActions)
    setNewActionId(parsedPayload.id)

    setTimeout(() => {
      setNewActionId(null)
    }, 1000)
  }, [])

  const handleRealtimeUpdate = useCallback((payload: RealtimePayload) => {
    setAgentActions((prev) => {
      const index = prev.All.findIndex((action) => action.id === payload.new.id)
      const parsedPayload = parsePayload(payload)

      switch (parsedPayload.type) {
        case "post":
          prev.Posts[index] = parsedPayload
          break
        case "reply":
          prev.Replies[index] = parsedPayload
          break
        case "like":
        case "repost":
          prev.Interactions[index] = parsedPayload
          break
      }

      prev.All[index] = parsedPayload

      return prev
    })
  }, [])

  const handleSortChange = (newSort: SortType) => {
    setSort(newSort)

    // maybe some potential optmization, but for now ima skip premature optimization
  }

  const handleApproveItem = async (actionId: string, postAt: Date | "instant" | "auto") => {
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_APPROVE_URL(actionId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ time: postAt }),
      })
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

      let postAtTime = new Date()
      let status: ActionApprovalStates = "pending"

      if (postAt === "instant") {
        postAtTime = new Date()
        status = "approved"
      } else if (postAt === "auto") {
        postAtTime = new Date(0)
        status = "scheduled"
      } else {
        postAtTime = postAt
        status = "scheduled"
      }
      setAgentActions((prev) => {
        const newActions = { ...prev }
        const index = newActions.All.findIndex((action) => action.id === actionId)
        newActions.All[index].status = status
        newActions.All[index].postAt = postAtTime

        return newActions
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
      setAgentActions((prev) => {
        const newActions = { ...prev }
        const index = newActions.All.findIndex((action) => action.id === actionId)
        newActions.All[index].status = "rejected"
        newActions.All[index].rejectionReason = reason
        return newActions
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

  const handleCancelPendingAction = async (actionId: string) => {
    try {
      const res = await fetchWithAuthClient(AGENT_ACTION_CANCEL_URL(actionId), {
        method: "POST",
      })
      if (!res.ok) {
        toast({
          title: "Error",
          description: "Failed to cancel pending action",
        })
      }
      toast({
        title: "Success",
        description: "Pending action cancelled",
      })
      setAgentActions((prev) => {
        const newActions = { ...prev }
        const index = newActions.All.findIndex((action) => action.id === actionId)
        newActions.All[index].status = "pending"
        newActions.All[index].postAt = null
        return newActions
      })
    } catch (error) {
      console.error(error)
    }
  }

  const handleUpdateActionContent = async (
    actionId: string,
    content: string,
    actionType: "post" | "reply" | "quote",
  ) => {
    try {
      const { error } = await updateActionContent(actionId, content, actionType)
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
        description: "Action content updated",
      })

      // Update the local state
      setAgentActions((prev) => {
        const newActions = { ...prev }
        const updateAction = (actions: ActionInfo[]) => {
          const index = actions.findIndex((action) => action.id === actionId)
          if (index >= 0) {
            const updatedAction = { ...actions[index] }
            switch (actionType) {
              case "post":
                updatedAction.data = {
                  ...updatedAction.data,
                  client: "twitter",
                  type: "post",
                  content: {
                    type: "text",
                    text: content,
                  },
                } as TwitterAction
                break
              case "reply":
                updatedAction.data = {
                  ...updatedAction.data,
                  client: "twitter",
                  type: "reply",
                  content: content,
                } as TwitterAction
                break
              case "quote":
                updatedAction.data = {
                  ...updatedAction.data,
                  client: "twitter",
                  type: "quote",
                  content: content,
                } as TwitterAction
                break
            }
            actions[index] = updatedAction
          }
        }

        updateAction(newActions.All)
        updateAction(newActions.Posts)
        updateAction(newActions.Replies)
        updateAction(newActions.Interactions)

        return newActions
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Error",
        description: "Failed to update action content",
        variant: "destructive",
      })
    }
  }

  const fetchNewActions = async (newFilters: AgentActivityFiltersType, newPage: number) => {
    try {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      abortControllerRef.current = new AbortController()
      const res = await fetch(`/api/analytics`, {
        method: "POST",
        body: JSON.stringify({
          agentId: id,
          type: activeTab,
          page: newPage,
          filters: newFilters,
          sort: sort,
        }),
        signal: abortControllerRef.current.signal,
      })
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
        setAgentActions((prev) => ({
          ...prev,
          [activeTab]: [
            ...prev[activeTab as keyof AgentActionsType],
            ...json[activeTab as keyof AgentActionsType],
          ],
        }))
      } else {
        setAgentActions(json)
      }
      setHasMore((prev) => ({
        ...prev,
        [activeTab]: json[activeTab as keyof AgentActionsType].length >= 50,
      }))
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
        (payload: RealtimePayload) => handleRealtimeInsert(payload),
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
        (payload: RealtimePayload) => handleRealtimeUpdate(payload),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [id, supabase, handleRealtimeInsert, handleRealtimeUpdate])

  return (
    <AgentAnalyticsContext.Provider
      value={{
        activeTab,
        setActiveTab,

        agentData,
        agentActions,

        sort,
        handleSortChange,

        handleApproveItem,
        handleRejectItem,
        handleUpdateActionContent,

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

        handleCancelPendingAction,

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
    throw new Error("useAgentAnalytics must be used within an AgentAnalyticsProvider")
  }
  return context
}
