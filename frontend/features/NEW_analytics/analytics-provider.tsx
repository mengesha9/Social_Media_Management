"use client"
import { UserInfo, UserInfoWithPreferences } from "@/types/user"
import { actionsTable, InferSelectModel } from "@squib/db"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import {
  constructFilterString,
  parseSupabaseErrorPayload,
  parseSupabasePayload,
  RealtimeErrorPayload,
  RealtimePayload,
} from "./utils"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/utils/toast"
import { ActionInfo, AgentErrorInfo, AgentInfo } from "@/types/agent"

export type AgentActionFilters = {
  actionType: ("posts" | "replies" | "likes" | "reposts" | "quotes")[]
  approvalState: ("approved" | "rejected" | "pending" | "scheduled")[]
  startDate: Date | undefined
  endDate: Date | undefined
}

const agentAnalyticsContext = createContext({
  agentData: {} as AgentInfo,
  setAgentData: (updater: AgentInfo | ((prev: AgentInfo) => AgentInfo)) => {},
  actions: [] as ActionInfo[],
  setActions: (
    actions: ActionInfo[] | ((prev: ActionInfo[]) => ActionInfo[])
  ) => {},
  user: {} as UserInfoWithPreferences,
  setUser: (
    user:
      | UserInfoWithPreferences
      | ((prev: UserInfoWithPreferences) => UserInfoWithPreferences)
  ) => {},
  activeTab: "actions" as "actions" | "settings" | "errors",
  setActiveTab: (tab: "actions" | "settings" | "errors") => {},
  filters: {} as AgentActionFilters,
  setFilters: (
    action:
      | AgentActionFilters
      | ((prev: AgentActionFilters) => AgentActionFilters)
  ) => {},
  isLoading: true,
  actionData: {} as ActionOverviewData,
  errors: [] as AgentErrorInfo[],
  errorFilters: {} as AgentErrorFilters,
  setErrorFilters: (
    errorFilters:
      | AgentErrorFilters
      | ((prev: AgentErrorFilters) => AgentErrorFilters)
  ) => {},
  errorData: {} as AgentErrorData,
  isErrorLoading: true,
})

export type ActionOverviewData = {
  totalCount: number | undefined
  countWithFilters: number | undefined
  approvalCount: number | undefined
  approvalRate: number | undefined
  pendingCount: number | undefined
}

export type AgentErrorFilters = {
  severity: ("error" | "warning" | "info")[]
  startDate: Date | undefined
  endDate: Date | undefined
}

export type AgentErrorData = {
  errorCount: number | undefined
  warningCount: number | undefined
  infoCount: number | undefined
}

export default function AnalyticsProvider({
  children,
  userInfo,
  agentInfo,
}: {
  children: React.ReactNode
  userInfo: UserInfo
  agentInfo: AgentInfo
}) {
  const [actions, setActions] = useState<ActionInfo[]>([])
  const [agentData, setAgentData] = useState<AgentInfo>(agentInfo)
  const [activeTab, setActiveTab] = useState<"actions" | "settings" | "errors">(
    "actions"
  )
  const [errors, setErrors] = useState<AgentErrorInfo[]>([])
  const [errorData, setErrorData] = useState<AgentErrorData>({
    errorCount: undefined,
    warningCount: undefined,
    infoCount: undefined,
  })
  const [errorFilters, setErrorFilters] = useState<AgentErrorFilters>({
    severity: ["error", "warning", "info"],
    startDate: undefined,
    endDate: undefined,
  })
  const [user, setUser] = useState<UserInfoWithPreferences>(userInfo)
  const [actionData, setActionData] = useState<ActionOverviewData>({
    totalCount: undefined,
    countWithFilters: undefined,
    approvalCount: undefined,
    approvalRate: undefined,
    pendingCount: undefined,
  })
  const [filters, setFilters] = useState<AgentActionFilters>({
    actionType: ["posts", "replies", "likes", "reposts", "quotes"],
    approvalState: ["approved", "scheduled", "pending"],
    startDate: undefined,
    endDate: undefined,
  })
  const [isErrorLoading, setIsErrorLoading] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const actionFetchAbortRef = useRef<AbortController | null>(null)
  const errorFetchAbortRef = useRef<AbortController | null>(null)
  const supabase = createClient()

  const handleRealtimeUpdate = useCallback((payload: RealtimePayload) => {
    setActions((prev) => {
      const prevCopy = [...prev]
      const parsedPayload = parseSupabasePayload(payload)
      const index = prevCopy.findIndex((action) => action.id === payload.new.id)

      prevCopy[index] = parsedPayload

      return prevCopy
    })
  }, [])

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parseSupabasePayload(payload)
    setActions((prev) => {
      const newActions = [parsedPayload, ...prev]
      if (newActions.length > 100) {
        return newActions.slice(0, 100)
      }
      return newActions
    })
  }, [])

  const handleRealtimeErrorUpdate = useCallback(
    (payload: RealtimeErrorPayload) => {
      const parsedPayload = parseSupabaseErrorPayload(payload)
      setErrors((prev) => {
        const prevCopy = [...prev]
        const index = prevCopy.findIndex(
          (error) => error.id === parsedPayload.id
        )
        if (index !== -1) {
          prevCopy[index] = parsedPayload
        }
        return prevCopy
      })
    },
    []
  )

  const handleRealtimeErrorInsert = useCallback(
    (payload: RealtimeErrorPayload) => {
      const parsedPayload = parseSupabaseErrorPayload(payload)

      // check if it fits our current filters
      if (errorFilters.severity.length === 0) {
        return
      }
      if (!errorFilters.severity.includes(parsedPayload.severity)) {
        return
      }
      if (
        errorFilters.startDate &&
        parsedPayload.createdAt < errorFilters.startDate
      ) {
        return
      }
      if (
        errorFilters.endDate &&
        parsedPayload.createdAt > errorFilters.endDate
      ) {
        return
      }

      setErrors((prev) => {
        const prevCopy = [...prev]
        prevCopy.push(parsedPayload)
        return prevCopy
      })
    },
    []
  )

  const handleRealtimeErrorDelete = useCallback(
    (payload: RealtimeErrorPayload) => {
      const parsedPayload = parseSupabaseErrorPayload(payload)
      setErrors((prev) => {
        const prevCopy = [...prev]
        const index = prevCopy.findIndex(
          (error) => error.id === parsedPayload.id
        )
        if (index !== -1) {
          prevCopy.splice(index, 1)
        }
        return prevCopy
      })
    },
    []
  )

  // for supabase realtime connection
  useEffect(() => {
    const channel = supabase
      .channel(`agent-actions-${agentInfo.id}`)
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "actions",
          filter: constructFilterString(agentInfo.id, filters),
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
          filter: constructFilterString(agentInfo.id, filters),
        },
        (payload: RealtimePayload) => handleRealtimeUpdate(payload)
      )
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "agent_errors",
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimeErrorPayload) => handleRealtimeErrorUpdate(payload)
      )
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "agent_errors",
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimeErrorPayload) => handleRealtimeErrorInsert(payload)
      )
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "agent_errors",
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimeErrorPayload) => handleRealtimeErrorDelete(payload)
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [
    agentInfo.id,
    supabase,
    handleRealtimeInsert,
    handleRealtimeUpdate,
    filters,
  ])

  // for when filters change
  useEffect(() => {
    const fetchActions = async () => {
      try {
        if (actionFetchAbortRef.current) {
          actionFetchAbortRef.current.abort()
        }
        actionFetchAbortRef.current = new AbortController()
        // setup url params to include filters
        const url = new URL("/api/actions", window.location.origin)
        url.searchParams.set("agentId", agentInfo.id)
        if (filters.actionType.length > 0) {
          url.searchParams.set("actionType", filters.actionType.join(","))
        }
        if (filters.approvalState.length > 0) {
          url.searchParams.set("approvalState", filters.approvalState.join(","))
        }
        if (filters.startDate) {
          url.searchParams.set("startDate", filters.startDate.toISOString())
        }
        if (filters.endDate) {
          url.searchParams.set("endDate", filters.endDate.toISOString())
        }
        if (
          !actionData.totalCount &&
          user.preferences.analyticsCardView.includes("total_count")
        ) {
          url.searchParams.set("totalCount", "true")
        }
        if (user.preferences.analyticsCardView.includes("count_with_filters")) {
          url.searchParams.set("countWithFilters", "true")
        }
        if (
          !actionData.approvalCount &&
          user.preferences.analyticsCardView.includes("approval_count")
        ) {
          url.searchParams.set("approvalCount", "true")
        }
        if (
          !actionData.approvalRate &&
          user.preferences.analyticsCardView.includes("approval_rate")
        ) {
          url.searchParams.set("approvalRate", "true")
        }
        if (
          !actionData.pendingCount &&
          user.preferences.analyticsCardView.includes("pending_count")
        ) {
          url.searchParams.set("pendingCount", "true")
        }
        // set right at fetch
        setIsLoading(true)
        const res = await fetch(url, {
          method: "GET",
          signal: actionFetchAbortRef.current.signal,
        })
        if (!res.ok) {
          throw new Error("Failed to fetch actions")
        }
        const { data, error } = await res.json()
        if (error || !data) {
          throw new Error("Failed to fetch actions")
        }
        const fixedData = data.actions.map(
          (data: InferSelectModel<typeof actionsTable>) => ({
            ...data,
            postAt:
              typeof data.postAt === "string"
                ? new Date(data.postAt)
                : data.postAt,
            createdAt:
              typeof data.createdAt === "string"
                ? new Date(data.createdAt)
                : data.createdAt,
            updatedAt:
              typeof data.updatedAt === "string"
                ? new Date(data.updatedAt)
                : data.updatedAt,
          })
        )
        setActionData({
          totalCount: data.totalCount
            ? data.totalCount
            : actionData.totalCount
              ? actionData.totalCount
              : undefined,
          countWithFilters: data.countWithFilters
            ? data.countWithFilters
            : actionData.countWithFilters
              ? actionData.countWithFilters
              : undefined,
          approvalCount: data.approvalCount
            ? data.approvalCount
            : actionData.approvalCount
              ? actionData.approvalCount
              : undefined,
          approvalRate: data.approvalRate
            ? data.approvalRate
            : actionData.approvalRate
              ? actionData.approvalRate
              : undefined,
          pendingCount: data.pendingCount
            ? data.pendingCount
            : actionData.pendingCount
              ? actionData.pendingCount
              : undefined,
        })
        setActions(fixedData)
        setIsLoading(false)
      } catch (error) {
        // if abort error, do nothing
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        setIsLoading(false)
        console.error(error)
        toast({
          title: "Failed to fetch actions",
          description: "Please try again later",
          variant: "destructive",
        })
      }
    }
    fetchActions()
  }, [filters, user.preferences.analyticsCardView])

  useEffect(() => {
    const fetchErrors = async () => {
      try {
        if (errorFetchAbortRef.current) {
          errorFetchAbortRef.current.abort()
        }
        errorFetchAbortRef.current = new AbortController()
        const url = new URL("/api/errors", window.location.origin)
        url.searchParams.set("agentId", agentInfo.id)
        if (errorFilters.severity.length > 0) {
          url.searchParams.set("severity", errorFilters.severity.join(","))
        }
        if (errorFilters.startDate) {
          url.searchParams.set(
            "startDate",
            errorFilters.startDate.toISOString()
          )
        }
        if (errorFilters.endDate) {
          url.searchParams.set("endDate", errorFilters.endDate.toISOString())
        }
        if (!errorData.errorCount) {
          url.searchParams.set("errorCount", "true")
        }
        if (!errorData.warningCount) {
          url.searchParams.set("warningCount", "true")
        }
        if (!errorData.infoCount) {
          url.searchParams.set("infoCount", "true")
        }
        setIsErrorLoading(true)
        const res = await fetch(url, {
          method: "GET",
          signal: errorFetchAbortRef.current.signal,
        })
        if (!res.ok) {
          throw new Error("Failed to fetch errors")
        }
        const { data, error } = await res.json()
        if (error || !data) {
          throw new Error("Failed to fetch errors")
        }
        setErrors(data.errors)
        setErrorData({
          errorCount: data.errorCount
            ? data.errorCount
            : errorData.errorCount
              ? errorData.errorCount
              : undefined,
          warningCount: data.warningCount
            ? data.warningCount
            : errorData.warningCount
              ? errorData.warningCount
              : undefined,
          infoCount: data.infoCount
            ? data.infoCount
            : errorData.infoCount
              ? errorData.infoCount
              : undefined,
        })
        setIsErrorLoading(false)
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        setIsErrorLoading(false)
        console.error(error)
        toast({
          title: "Failed to fetch errors",
          description: "Please try again later",
          variant: "destructive",
        })
      }
    }
    fetchErrors()
  }, [errorFilters])

  return (
    <agentAnalyticsContext.Provider
      value={{
        agentData,
        setAgentData,
        actions,
        setActions,
        user,
        setUser,
        activeTab,
        setActiveTab,
        filters,
        setFilters,
        isLoading,
        actionData,
        errors,
        errorFilters,
        setErrorFilters,
        errorData,
        isErrorLoading,
      }}
    >
      {children}
    </agentAnalyticsContext.Provider>
  )
}

export function useAgentAnalytics() {
  const context = useContext(agentAnalyticsContext)
  if (context === undefined) {
    throw new Error(
      "useAgentAnalytics must be used within an AgentAnalyticsProvider"
    )
  }
  return context
}
