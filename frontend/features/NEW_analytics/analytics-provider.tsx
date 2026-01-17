"use client"
import { AgentStatus } from "@/context/agent-status/agent-status-provider"
import { fetchCalendarEntries } from "@/fetches/calendar"
import { createClient } from "@/lib/supabase/client"
import { trpc } from "@/lib/trpc/react"
import { ActionInfo, AgentErrorInfo, AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import type { Action } from "@squib/db"
import {
  agentMetricsTable,
  charactersTable,
  documentUploadsTable,
  imageUploadsTable,
  InferSelectModel,
  videoUploadsTable,
} from "@squib/db"
import { useSearchParams } from "next/navigation"
import {
  createContext,
  Dispatch,
  SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import {
  parseSupabaseErrorPayload,
  parseSupabasePayload,
  RealtimeErrorPayload,
  RealtimePayload,
} from "./utils"

export type ImageUpload = InferSelectModel<typeof imageUploadsTable> & {
  signedUrl?: string
}

export type DocumentUpload = InferSelectModel<typeof documentUploadsTable>

export type VideoUpload = InferSelectModel<typeof videoUploadsTable> & {
  signedUrl?: string
}

export type Character = InferSelectModel<typeof charactersTable>

export type AgentTab =
  | "actions"
  | "settings"
  | "errors"
  | "training"
  | "knowledge"
  | "calendar"
  | "analytics"
  | "leads"
  | "media"
  | "growth"
  | "feedback"
  | "dms"

const REVIEW_PAGE_SIZE = 10

export type AgentActionFilters = {
  actionType: (
    | "post"
    | "reply"
    | "like"
    | "repost"
    | "quote"
    | "comment"
    | "upvote"
    | "downvote"
    | "dm"
  )[]
  approvalState: ("approved" | "rejected" | "pending" | "scheduled" | "failed" | "flagged")[]
  startDate: Date | undefined
  endDate: Date | undefined
}

// Add calendar-specific types
export type CalendarData = {
  scheduledActions: ActionInfo[]
  pendingActions: ActionInfo[]
  isCalendarLoading: boolean
  totalPendingCount: number
  hasMorePending: boolean
  pendingPage: number
}

export type SortType = {
  currentSortingRule: "createdAt" | "postAt"
  createdAt: "asc" | "desc"
  updatedAt: "asc" | "desc"
  postAt: "asc" | "desc"
}

type AnalyticsAgentInfo = AgentInfo<{
  withSettings: true
  withCredentials: true
  withLogs: true
  withCharacter: true
  withImages: true
  withDocuments: true
  withVideos: true
  withBucket: true
}> & {
  images: ImageUpload[]
  documents: DocumentUpload[]
  videos: VideoUpload[]
}

type AnalyticsUserInfo = UserInfo<{
  withPreferences: true
  withCredentials: true
  withCharacters: true
  withMetadata: true
  withAgencyRole: true
}>

const agentAnalyticsContext = createContext({
  agentData: {} as AnalyticsAgentInfo,
  setAgentData: (
    updater: AnalyticsAgentInfo | ((prev: AnalyticsAgentInfo) => AnalyticsAgentInfo),
  ) => {},
  actions: [] as ActionInfo[],
  setActions: (actions: ActionInfo[] | ((prev: ActionInfo[]) => ActionInfo[])) => {},
  user: {} as AnalyticsUserInfo,
  setUser: (user: AnalyticsUserInfo | ((prev: AnalyticsUserInfo) => AnalyticsUserInfo)) => {},
  activeTab: "actions" as AgentTab,
  setActiveTab: (tab: AgentTab) => {},
  filters: {} as AgentActionFilters,
  setFilters: (
    action: AgentActionFilters | ((prev: AgentActionFilters) => AgentActionFilters),
  ) => {},
  isLoading: true,
  actionData: {} as ActionOverviewData,
  errors: [] as AgentErrorInfo[],
  errorFilters: {} as AgentErrorFilters,
  setErrorFilters: (
    errorFilters: AgentErrorFilters | ((prev: AgentErrorFilters) => AgentErrorFilters),
  ) => {},
  errorData: {} as AgentErrorData,
  isErrorLoading: true,
  setErrors: (errors: AgentErrorInfo[] | ((prev: AgentErrorInfo[]) => AgentErrorInfo[])) => {},
  characters: [] as Character[],
  setCharacters: (characters: Character[] | ((prev: Character[]) => Character[])) => {},
  page: 0,
  setPage: (page: number) => {},
  limit: 20,
  setLimit: (limit: number) => {},
  prefetchedActions: {} as Record<number, ActionInfo[]>,
  setPrefetchedActions: (
    actions:
      | Record<number, ActionInfo[]>
      | ((prev: Record<number, ActionInfo[]>) => Record<number, ActionInfo[]>),
  ) => {},
  visiblePages: [] as number[],
  setVisiblePages: (pages: number[] | ((prev: number[]) => number[])) => {},
  chartData: [] as AnalyticsChartData,
  hasNextPage: false,
  loadNextPage: async () => {},
  refreshActions: async () => {},
  reviewLinks: [] as AgentReviewLinkSummary[],
  setReviewLinks: (
    updater:
      | AgentReviewLinkSummary[]
      | ((prev: AgentReviewLinkSummary[]) => AgentReviewLinkSummary[]),
  ) => {},
  isReviewLoading: false,
  refreshReviewLinks: async () => {},
  reviewFilters: { status: "all", search: "" } as ReviewFilters,
  setReviewFilters: (filters: ReviewFilters | ((prev: ReviewFilters) => ReviewFilters)) => {},
  reviewPagination: { page: 0, limit: REVIEW_PAGE_SIZE, total: 0 } as ReviewPaginationState,
  setReviewPage: (page: number) => {},
  // Calendar-specific data and functions
  calendarData: {} as CalendarData,
  setCalendarData: (updater: CalendarData | ((prev: CalendarData) => CalendarData)) => {},
  fetchScheduledActions: async (
    silent?: boolean,
    filters?: { platform?: string; types?: string[]; statuses?: string[] },
  ) => {},
  fetchPendingActions: async (page?: number, append?: boolean) =>
    Promise.resolve({ actions: [] as ActionInfo[], hasNextPage: false, totalCount: 0 }),
  loadMorePendingActions: async () => {},
  refreshCalendarData: async () => {},
  updateActionStatus: (
    actionId: string,
    newStatus: "scheduled" | "rejected" | "pending" | "flagged",
    postAt?: Date,
  ) => {},
  // Agent data refresh
  refreshAgentData: async () => {},
  // User role for access control
  userRole: null as "owner" | "admin" | "member" | "viewer" | null,
})

export type ActionOverviewData = {
  totalCount: number | undefined
  countWithFilters: number | undefined
  approvalCount: number | undefined
  approvalRate: number | undefined
  pendingCount: number | undefined
}

export type AgentErrorFilters = {
  level: ("error" | "warn" | "info" | "other")[]
  startDate: Date | undefined
  endDate: Date | undefined
}

export type AgentErrorData = {
  errorCount: number | undefined
  warningCount: number | undefined
  infoCount: number | undefined
}

export type AnalyticsChartData = InferSelectModel<typeof agentMetricsTable>[]

export type AgentReviewLinkSummary = {
  id: string
  agentId: string
  token: string
  status: string
  expiresAt: string | null
  recipientEmail: string | null
  recipientPhone: string | null
  metadata: Record<string, unknown> | null
  notes: string | null
  viewCount: number
  firstViewedAt: string | null
  lastViewedAt: string | null
  createdAt: string
  updatedAt: string
  actions: Array<{
    reviewLinkActionId: string
    actionId: string
    sortOrder: number
    status: string | null
    type: string | null
    client: string | null
    createdAt: string | null
    updatedAt: string | null
    postAt: string | null
    data: Action | null
  }>
  feedback: Array<{
    id: string
    actionId: string | null
    feedbackType: "comment" | "approved" | "rejected"
    comment: string | null
    authorName: string | null
    authorEmail: string | null
    authorPhone: string | null
    metadata: Record<string, unknown> | null
    isResolved: boolean
    submittedAt: string
    updatedAt: string
  }>
  actionCount: number
  feedbackCount: number
  unresolvedFeedbackCount: number
}

export type ReviewFilters = {
  status: string
  search: string
}

export type ReviewPaginationState = {
  page: number
  limit: number
  total: number
}

export default function AnalyticsProvider({
  children,
  userInfo,
  agentInfo,
  initialCharacters,
  chartData,
}: {
  children: React.ReactNode
  userInfo: AnalyticsUserInfo
  agentInfo: AnalyticsAgentInfo
  initialCharacters: Character[]
  chartData: AnalyticsChartData
}) {
  const searchParams = useSearchParams()
  const tabFromUrl = searchParams?.get("tab") as AgentTab | null
  const initialTab =
    tabFromUrl &&
    [
      "actions",
      "settings",
      "errors",
      "training",
      "knowledge",
      "calendar",
      "analytics",
      "leads",
      "media",
      "growth",
      "feedback",
    ].includes(tabFromUrl)
      ? tabFromUrl
      : "actions"

  const [actions, setActions] = useState<ActionInfo[]>([])
  const [actionsRefreshToken, setActionsRefreshToken] = useState(0)
  const [agentData, setAgentData] = useState<AnalyticsAgentInfo>(agentInfo)
  const [activeTab, setActiveTab] = useState<AgentTab>(initialTab)
  const [errors, setErrors] = useState<AgentErrorInfo[]>([])
  const [errorData, setErrorData] = useState<AgentErrorData>({
    errorCount: undefined,
    warningCount: undefined,
    infoCount: undefined,
  })
  const [characters, setCharacters] = useState<Character[]>(initialCharacters)
  const [errorFilters, setErrorFilters] = useState<AgentErrorFilters>({
    level: ["error", "warn", "info", "other"],
    startDate: undefined,
    endDate: undefined,
  })
  const [user, setUser] = useState<AnalyticsUserInfo>(userInfo)
  const [actionData, setActionData] = useState<ActionOverviewData>({
    totalCount: undefined,
    countWithFilters: undefined,
    approvalCount: undefined,
    approvalRate: undefined,
    pendingCount: undefined,
  })
  const getPlatformActionTypes = (
    client: string,
  ): (
    | "post"
    | "reply"
    | "like"
    | "repost"
    | "quote"
    | "comment"
    | "upvote"
    | "downvote"
    | "dm"
  )[] => {
    switch (client) {
      case "twitter":
        return ["post", "reply", "like", "repost", "quote", "dm"]
      case "linkedin":
        return ["post", "reply", "comment", "like", "repost", "quote"]
      case "reddit":
        return ["post", "comment", "upvote", "downvote"]
      default:
        return ["post", "reply", "like", "repost", "quote", "comment", "upvote", "downvote"]
    }
  }

  const [filters, setFilters] = useState<AgentActionFilters>({
    actionType: getPlatformActionTypes(agentInfo.client),
    approvalState: ["approved", "scheduled", "pending"],
    startDate: undefined,
    endDate: undefined,
  })
  const [isErrorLoading, setIsErrorLoading] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [limit, setLimit] = useState(20)
  const [page, setPage] = useState(0)
  const [prefetchedActions, setPrefetchedActions] = useState<Record<number, ActionInfo[]>>({})
  const [visiblePages, setVisiblePages] = useState<number[]>([])
  const [reviewLinks, setReviewLinks] = useState<AgentReviewLinkSummary[]>([])
  const [isReviewLoading, setIsReviewLoading] = useState(true)
  const [reviewFilters, setReviewFiltersState] = useState<ReviewFilters>({
    status: "all",
    search: "",
  })
  const [reviewPagination, setReviewPagination] = useState<ReviewPaginationState>({
    page: 0,
    limit: REVIEW_PAGE_SIZE,
    total: 0,
  })
  const actionFetchAbortRef = useRef<AbortController | null>(null)
  const errorFetchAbortRef = useRef<AbortController | null>(null)
  const filterChangeRef = useRef(false)
  const filtersRef = useRef(filters)
  const errorFiltersRef = useRef(errorFilters)
  const supabase = createClient()

  // Calendar-specific state
  const [calendarData, setCalendarData] = useState<CalendarData>({
    scheduledActions: [],
    pendingActions: [],
    isCalendarLoading: true,
    totalPendingCount: 0,
    hasMorePending: true,
    pendingPage: 0,
  })
  const calendarFetchAbortRef = useRef<AbortController | null>(null)
  // Track if fetchPendingActions is in progress to prevent duplicate calls and multiple error toasts
  const isFetchingPendingRef = useRef(false)

  const trpcUtils = trpc.useUtils()

  const loadReviewLinks = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!agentData.id) {
        setReviewLinks([])
        setReviewPagination((prev) => {
          if (prev.total === 0 && prev.page === 0) {
            return prev
          }
          return {
            page: 0,
            limit: REVIEW_PAGE_SIZE,
            total: 0,
          }
        })
        if (!options?.silent) {
          setIsReviewLoading(false)
        }
        return
      }

      if (!options?.silent) {
        setIsReviewLoading(true)
      }

      try {
        const data = await trpcUtils.review.getAgentReviewLinks.fetch({
          agentId: agentData.id,
          limit: REVIEW_PAGE_SIZE,
          page: reviewPagination.page,
          status: reviewFilters.status !== "all" ? reviewFilters.status : undefined,
          search: reviewFilters.search || undefined,
        })

        if (!Array.isArray(data.reviewLinks)) {
          throw new Error("Failed to load client feedback")
        }

        setReviewLinks(data.reviewLinks as AgentReviewLinkSummary[])
        setReviewPagination((prev) => {
          const nextPage = typeof data.page === "number" ? data.page : prev.page
          const nextTotal =
            typeof data.totalCount === "number"
              ? data.totalCount
              : (data.reviewLinks?.length ?? prev.total ?? 0)

          if (prev.page === nextPage && prev.total === nextTotal) {
            return prev
          }

          return {
            page: nextPage,
            limit: REVIEW_PAGE_SIZE,
            total: nextTotal,
          }
        })
      } catch (error) {
        toast({
          title: "Unable to load client feedback",
          description: error instanceof Error ? error.message : "Please try again later.",
          variant: "destructive",
        })
      } finally {
        if (!options?.silent) {
          setIsReviewLoading(false)
        }
      }
    },
    [agentData.id, reviewFilters.search, reviewFilters.status, reviewPagination.page, trpcUtils],
  )

  const refreshReviewLinks = useCallback(async () => {
    await loadReviewLinks({ silent: true })
  }, [loadReviewLinks])

  const setReviewFilters = useCallback<Dispatch<SetStateAction<ReviewFilters>>>((updater) => {
    setReviewFiltersState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater
      if (next.status !== prev.status || next.search !== prev.search) {
        setReviewPagination((pagination) => ({
          ...pagination,
          page: 0,
        }))
      }
      return next
    })
  }, [])

  const setReviewPage = useCallback((pageNumber: number) => {
    setReviewPagination((prev) => {
      const nextPage = Math.max(0, pageNumber)
      if (prev.page === nextPage) {
        return prev
      }
      return {
        ...prev,
        page: nextPage,
      }
    })
  }, [])

  useEffect(() => {
    loadReviewLinks().catch(() => {
      setIsReviewLoading(false)
    })
  }, [loadReviewLinks])

  useEffect(() => {
    if (activeTab === "feedback") {
      loadReviewLinks({ silent: true }).catch(() => {})
    }
  }, [activeTab, loadReviewLinks])

  useEffect(() => {
    if (!agentData.id) {
      return
    }

    const channel = supabase
      .channel(`review-links-${agentData.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "review_links",
          filter: `agent_id=eq.${agentData.id}`,
        },
        () => {
          loadReviewLinks({ silent: true }).catch(() => {})
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [agentData.id, supabase, loadReviewLinks])

  useEffect(() => {
    if (user?.metadata?.timezone) {
      localStorage.setItem("user_timezone", user.metadata.timezone)
    }
  }, [user?.metadata?.timezone])

  useEffect(() => {
    if (user?.metadata?.timezone) {
      localStorage.setItem("user_timezone", user.metadata.timezone)
    }
  }, [user?.metadata?.timezone])

  useEffect(() => {
    const fetchImages = async () => {
      // add signedUrls to images if not present
      const needsSignedUrls = agentData.images.filter((img) => !(img as ImageUpload).signedUrl)
      const hasSignedUrls = agentData.images.filter((img) => (img as ImageUpload).signedUrl)
      if (needsSignedUrls.length > 0) {
        const { data, error } = await supabase.storage.from("agent-create-files").createSignedUrls(
          needsSignedUrls.map((img) => img.path),
          3600,
        ) // 1 hour
        if (error || !data) {
          toast({
            title: "Error fetching images",
            description: "Please try again later.",
            variant: "destructive",
          })
          return
        }
        needsSignedUrls.forEach((img, index) => {
          ;(img as ImageUpload).signedUrl = data[index].signedUrl
        })
        setAgentData((prev) => ({
          ...prev,
          images: [...hasSignedUrls, ...needsSignedUrls],
        }))
      }
    }
    fetchImages()
  }, [agentData.images.length])

  useEffect(() => {
    const fetchVideos = async () => {
      // add signedUrls to videos if not present
      const needsSignedUrls = agentData.videos.filter((vid) => !(vid as VideoUpload).signedUrl)
      const hasSignedUrls = agentData.videos.filter((vid) => (vid as VideoUpload).signedUrl)
      if (needsSignedUrls.length > 0) {
        const { data, error } = await supabase.storage.from("agent-create-files").createSignedUrls(
          needsSignedUrls.map((vid) => vid.path),
          3600,
        ) // 1 hour
        if (error || !data) {
          // Don't show toast for videos - it's not critical
          console.warn("Error fetching video signed URLs:", error)
          return
        }
        needsSignedUrls.forEach((vid, index) => {
          ;(vid as VideoUpload).signedUrl = data[index].signedUrl
        })
        setAgentData((prev) => ({
          ...prev,
          videos: [...hasSignedUrls, ...needsSignedUrls],
        }))
      }
    }
    fetchVideos()
  }, [agentData.videos.length])

  const handleRealtimeUpdate = useCallback((payload: RealtimePayload) => {
    setActions((prev) => {
      const prevCopy = [...prev]
      const parsedPayload = parseSupabasePayload(payload)
      const normalizedPayload = {
        ...parsedPayload,
        flaggedAt: parsedPayload.flaggedAt ? new Date(parsedPayload.flaggedAt) : null,
      }

      // Validate LinkedIn action data structure for real-time updates
      if (parsedPayload.client === "linkedin" && parsedPayload.data) {
        const actionData = parsedPayload.data as any

        // Ensure required fields exist
        if (!actionData.type && parsedPayload.type) {
          console.warn("[Analytics] LinkedIn real-time update missing data.type, recovering", {
            actionId: parsedPayload.id,
            actionType: parsedPayload.type,
          })
          actionData.type = parsedPayload.type
        }

        if (!actionData.client) {
          actionData.client = "linkedin"
        }

        if (!actionData.content || typeof actionData.content !== "object") {
          actionData.content = {
            type: "text",
            text: actionData?.text || "[Content unavailable]",
          }
        }

        if (!Array.isArray(actionData.variations)) {
          actionData.variations = []
        }

        if (typeof actionData.selectedIndex !== "number") {
          actionData.selectedIndex = 0
        }

        parsedPayload.data = actionData
      }

      const index = prevCopy.findIndex((action) => action.id === payload.new.id)

      if (index !== -1) {
        // Check if the updated action still matches our current filters
        const currentFilters = filtersRef.current
        let shouldKeep = true

        if (currentFilters.actionType.length > 0) {
          if (!currentFilters.actionType.includes(normalizedPayload.type)) {
            shouldKeep = false
          }
        }
        if (currentFilters.approvalState.length > 0) {
          if (!currentFilters.approvalState.includes(normalizedPayload.status)) {
            shouldKeep = false
          }
        }
        if (currentFilters.startDate && normalizedPayload.createdAt < currentFilters.startDate) {
          shouldKeep = false
        }
        if (currentFilters.endDate && normalizedPayload.createdAt > currentFilters.endDate) {
          shouldKeep = false
        }

        if (shouldKeep) {
          const existingAction = prevCopy[index]
          const mergedAction = { ...existingAction }

          for (const key in normalizedPayload) {
            const value = (normalizedPayload as any)[key]
            if (value !== undefined) {
              // Deep merge for data field to preserve existing fields while updating new ones
              if (key === "data" && existingAction.data && typeof value === "object") {
                const newImageData =
                  (value as any).imageData !== undefined
                    ? (value as any).imageData
                    : (existingAction.data as any).imageData
                const hasImages =
                  newImageData && Array.isArray(newImageData) && newImageData.length > 0

                ;(mergedAction as any)[key] = {
                  ...(existingAction.data as any),
                  ...value,
                  // Ensure imageData is properly merged (replace if new, keep if not present)
                  imageData: newImageData,
                  // Remove imageGeneratingCount if imageData is present (images have arrived)
                  imageGeneratingCount: hasImages
                    ? undefined
                    : (value as any).imageGeneratingCount !== undefined
                      ? (value as any).imageGeneratingCount
                      : (existingAction.data as any).imageGeneratingCount,
                }
              } else {
                ;(mergedAction as any)[key] = value
              }
            }
          }

          prevCopy[index] = mergedAction
        } else {
          prevCopy.splice(index, 1)
        }
      }

      return prevCopy
    })
  }, [])

  const handleRealtimeInsert = useCallback((payload: RealtimePayload) => {
    const parsedPayload = parseSupabasePayload(payload)

    // Validate LinkedIn action data structure for real-time inserts
    if (parsedPayload.client === "linkedin" && parsedPayload.data) {
      const actionData = parsedPayload.data as any

      // Ensure required fields exist
      if (!actionData.type && parsedPayload.type) {
        console.warn("[Analytics] LinkedIn real-time action missing data.type, recovering", {
          actionId: parsedPayload.id,
          actionType: parsedPayload.type,
        })
        actionData.type = parsedPayload.type
      }

      if (!actionData.client) {
        actionData.client = "linkedin"
      }

      if (!actionData.content || typeof actionData.content !== "object") {
        actionData.content = {
          type: "text",
          text: actionData?.text || "[Content unavailable]",
        }
      }

      if (!Array.isArray(actionData.variations)) {
        actionData.variations = []
      }

      if (typeof actionData.selectedIndex !== "number") {
        actionData.selectedIndex = 0
      }

      parsedPayload.data = actionData
    }

    const normalizedPayload = {
      ...parsedPayload,
      flaggedAt: parsedPayload.flaggedAt ? new Date(parsedPayload.flaggedAt) : null,
    }

    // check if it fits our current filters
    const currentFilters = filtersRef.current
    if (currentFilters.actionType.length > 0) {
      if (!currentFilters.actionType.includes(normalizedPayload.type)) {
        return
      }
    }
    if (currentFilters.approvalState.length > 0) {
      if (!currentFilters.approvalState.includes(normalizedPayload.status)) {
        return
      }
    }
    if (currentFilters.startDate && normalizedPayload.createdAt < currentFilters.startDate) {
      return
    }
    if (currentFilters.endDate && normalizedPayload.createdAt > currentFilters.endDate) {
      return
    }

    setActions((prev) => {
      // Check if action already exists (might have been added by refreshActions)
      const existingIndex = prev.findIndex((a) => a.id === normalizedPayload.id)
      if (existingIndex !== -1) {
        // Update existing action with any new data (like imageGeneratingCount)
        const updated = [...prev]
        const existingAction = updated[existingIndex]
        const mergedAction = {
          ...existingAction,
          ...normalizedPayload,
          // Preserve imageGeneratingCount if it exists in the new payload
          data: {
            ...(existingAction.data as any),
            ...(normalizedPayload.data as any),
            imageGeneratingCount:
              (normalizedPayload.data as any).imageGeneratingCount !== undefined
                ? (normalizedPayload.data as any).imageGeneratingCount
                : (existingAction.data as any).imageGeneratingCount,
          },
        }
        updated[existingIndex] = mergedAction as any
        return updated
      }
      // Add new action
      const newActions = [{ ...normalizedPayload, isNew: true }, ...prev]
      if (newActions.length > 100) {
        return newActions.slice(0, 100)
      }
      return newActions
    })
  }, [])

  const handleRealtimeErrorUpdate = useCallback((payload: RealtimeErrorPayload) => {
    const parsedPayload = parseSupabaseErrorPayload(payload)
    setErrors((prev) => {
      const prevCopy = [...prev]
      const index = prevCopy.findIndex((error) => error.id === parsedPayload.id)
      if (index !== -1) {
        prevCopy[index] = parsedPayload
      }
      return prevCopy
    })
  }, [])

  const handleRealtimeErrorInsert = useCallback((payload: RealtimeErrorPayload) => {
    const parsedPayload = parseSupabaseErrorPayload(payload)

    // check if it fits our current filters
    const currentErrorFilters = errorFiltersRef.current
    if (currentErrorFilters.level.length === 0) {
      return
    }
    if (!currentErrorFilters.level.includes(parsedPayload.level)) {
      return
    }
    if (currentErrorFilters.startDate && parsedPayload.createdAt < currentErrorFilters.startDate) {
      return
    }
    if (currentErrorFilters.endDate && parsedPayload.createdAt > currentErrorFilters.endDate) {
      return
    }

    setErrors((prev) => {
      const prevCopy = [...prev]
      prevCopy.push(parsedPayload)
      return prevCopy
    })
  }, [])

  // separate schema listeners - public & agents
  useEffect(() => {
    const channel = supabase
      .channel(`actions`)
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "actions",
          filter: `agent_id=eq.${agentInfo.id}`,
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
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimePayload) => handleRealtimeUpdate(payload),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [agentInfo.id, supabase, handleRealtimeInsert, handleRealtimeUpdate])

  useEffect(() => {
    const channel = supabase
      .channel(`agent-errors`)
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "agents",
          table: "agent_user_logs",
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimeErrorPayload) => handleRealtimeErrorUpdate(payload),
      )
      .on(
        // @ts-expect-error Supabase realtime API typing issue
        "postgres_changes",
        {
          event: "INSERT",
          schema: "agents",
          table: "agent_user_logs",
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimeErrorPayload) => handleRealtimeErrorInsert(payload),
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [agentInfo.id, supabase, handleRealtimeErrorInsert, handleRealtimeErrorUpdate])

  useEffect(() => {
    // Update filters ref whenever filters change
    filtersRef.current = filters
    setPage(0)
    setPrefetchedActions({})
    filterChangeRef.current = true
  }, [filters])

  // for when filters change
  useEffect(() => {
    const fetchActions = async () => {
      try {
        if (actionFetchAbortRef.current) {
          actionFetchAbortRef.current.abort()
        }
        actionFetchAbortRef.current = new AbortController()
        if (prefetchedActions[page] && !filterChangeRef.current) {
          setActions(prefetchedActions[page])
          return
        }
        // setup url params to include filters
        const url = new URL("/api/actions", window.location.origin)
        url.searchParams.set("agentId", agentInfo.id)
        url.searchParams.set("limit", limit.toString())
        url.searchParams.set("offset", (page * limit).toString())
        if (filters.actionType.length > 0) {
          url.searchParams.set("actionType", filters.actionType.join(","))
        } else {
          const allPlatformTypes =
            agentInfo.client === "twitter"
              ? ["post", "reply", "like", "repost", "quote"]
              : agentInfo.client === "linkedin"
                ? ["post", "reply", "comment", "like", "repost"]
                : agentInfo.client === "reddit"
                  ? ["post", "comment", "upvote", "downvote"]
                  : ["post", "reply", "like", "repost", "quote", "comment", "upvote", "downvote"]
          url.searchParams.set("actionType", allPlatformTypes.join(","))
        }
        if (filters.approvalState.length > 0) {
          url.searchParams.set("approvalState", filters.approvalState.join(","))
        } else {
          url.searchParams.set("approvalState", ["approved", "scheduled", "pending"].join(","))
        }
        if (filters.startDate) {
          url.searchParams.set("startDate", filters.startDate.toISOString())
        }
        if (filters.endDate) {
          url.searchParams.set("endDate", filters.endDate.toISOString())
        }
        if (user.preferences.analyticsCardView.includes("total_count")) {
          url.searchParams.set("totalCount", "true")
        }
        if (user.preferences.analyticsCardView.includes("count_with_filters")) {
          url.searchParams.set("countWithFilters", "true")
        }
        if (user.preferences.analyticsCardView.includes("approval_count")) {
          url.searchParams.set("approvalCount", "true")
        }
        if (user.preferences.analyticsCardView.includes("approval_rate")) {
          url.searchParams.set("approvalRate", "true")
        }
        if (user.preferences.analyticsCardView.includes("pending_count")) {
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
        const fixedData = data.actions.map((data: ActionInfo) => ({
          ...data,
          postAt: data.postAt
            ? typeof data.postAt === "string"
              ? new Date(data.postAt)
              : data.postAt
            : null,
          createdAt: typeof data.createdAt === "string" ? new Date(data.createdAt) : data.createdAt,
          updatedAt: typeof data.updatedAt === "string" ? new Date(data.updatedAt) : data.updatedAt,
          flaggedAt: data.flaggedAt
            ? typeof data.flaggedAt === "string"
              ? new Date(data.flaggedAt)
              : data.flaggedAt
            : null,
          flaggedByUser: data.flaggedByUser ?? null,
        }))
        setActionData({
          totalCount: data.totalCount ?? actionData.totalCount,
          countWithFilters: data.countWithFilters ?? actionData.countWithFilters,
          approvalCount: data.approvalCount ?? actionData.approvalCount,
          approvalRate: data.approvalRate ?? actionData.approvalRate,
          pendingCount: data.pendingCount ?? actionData.pendingCount,
        })
        setActions(fixedData)
        setIsLoading(false)
      } catch (error: any) {
        // if abort error, do nothing
        if (
          typeof window !== "undefined" &&
          error instanceof DOMException &&
          error.name === "AbortError"
        ) {
          return
        }
        // Also check for abort error without DOMException (for SSR)
        if (error?.name === "AbortError") {
          return
        }
        setIsLoading(false)
        toast({
          title: "Failed to fetch actions",
          description: "Please try again later",
          variant: "destructive",
        })
      }
    }
    fetchActions()
    filterChangeRef.current = false
  }, [filters, user.preferences.analyticsCardView, page, actionsRefreshToken])

  const refreshActions = useCallback(async () => {
    // Force a refetch of the actions list (useful when realtime inserts are delayed/missed).
    setPrefetchedActions({})
    setPage(0)
    filterChangeRef.current = true
    setActionsRefreshToken(Date.now())
  }, [])

  useEffect(() => {
    const prefetchPages = async () => {
      if (filterChangeRef.current) {
        return
      }
      if (!visiblePages || visiblePages.length === 0) {
        setPrefetchedActions({})
        return
      }
      const newPrefetched: Record<number, ActionInfo[]> = {}
      await Promise.all(
        visiblePages.map(async (p) => {
          const url = new URL("/api/actions", window.location.origin)
          url.searchParams.set("agentId", agentInfo.id)
          url.searchParams.set("limit", limit.toString())
          url.searchParams.set("offset", (p * limit).toString())
          if (filters.actionType.length > 0) {
            url.searchParams.set("actionType", filters.actionType.join(","))
          } else {
            const allPlatformTypes =
              agentInfo.client === "twitter"
                ? ["post", "reply", "like", "repost", "quote"]
                : agentInfo.client === "linkedin"
                  ? ["post", "reply", "comment", "like", "repost", "quote"]
                  : agentInfo.client === "reddit"
                    ? ["post", "comment", "upvote", "downvote"]
                    : ["post", "reply", "like", "repost", "quote", "comment", "upvote", "downvote"]
            url.searchParams.set("actionType", allPlatformTypes.join(","))
          }
          if (filters.approvalState.length > 0) {
            url.searchParams.set("approvalState", filters.approvalState.join(","))
          } else {
            url.searchParams.set("approvalState", ["approved", "scheduled", "pending"].join(","))
          }
          if (filters.startDate) {
            url.searchParams.set("startDate", filters.startDate.toISOString())
          }
          if (filters.endDate) {
            url.searchParams.set("endDate", filters.endDate.toISOString())
          }
          if (
            actionData.totalCount === undefined &&
            user.preferences.analyticsCardView.includes("total_count")
          ) {
            url.searchParams.set("totalCount", "true")
          }
          if (user.preferences.analyticsCardView.includes("count_with_filters")) {
            url.searchParams.set("countWithFilters", "true")
          }
          if (
            actionData.approvalCount === undefined &&
            user.preferences.analyticsCardView.includes("approval_count")
          ) {
            url.searchParams.set("approvalCount", "true")
          }
          if (
            actionData.approvalRate === undefined &&
            user.preferences.analyticsCardView.includes("approval_rate")
          ) {
            url.searchParams.set("approvalRate", "true")
          }
          if (
            actionData.pendingCount === undefined &&
            user.preferences.analyticsCardView.includes("pending_count")
          ) {
            url.searchParams.set("pendingCount", "true")
          }
          const res = await fetch(url, { method: "GET" })
          if (res.ok) {
            const { data, error } = await res.json()
            if (error || !data) {
              throw new Error("Failed to fetch actions")
            }
            const fixedData = data.actions.map((data: ActionInfo) => ({
              ...data,
              postAt: data.postAt
                ? typeof data.postAt === "string"
                  ? new Date(data.postAt)
                  : data.postAt
                : null,
              createdAt:
                typeof data.createdAt === "string" ? new Date(data.createdAt) : data.createdAt,
              updatedAt:
                typeof data.updatedAt === "string" ? new Date(data.updatedAt) : data.updatedAt,
              flaggedAt: data.flaggedAt
                ? typeof data.flaggedAt === "string"
                  ? new Date(data.flaggedAt)
                  : data.flaggedAt
                : null,
              flaggedByUser: data.flaggedByUser ?? null,
            }))
            newPrefetched[p] = fixedData
          }
        }),
      )
      setPrefetchedActions(newPrefetched)
    }
    prefetchPages()
  }, [visiblePages])

  useEffect(() => {
    // Update errorFilters ref whenever errorFilters change
    errorFiltersRef.current = errorFilters
  }, [errorFilters])

  useEffect(() => {
    const fetchErrors = async () => {
      try {
        if (errorFetchAbortRef.current) {
          errorFetchAbortRef.current.abort()
        }
        errorFetchAbortRef.current = new AbortController()
        const url = new URL("/api/errors", window.location.origin)
        url.searchParams.set("agentId", agentInfo.id)
        if (errorFilters.level.length > 0) {
          url.searchParams.set("severity", errorFilters.level.join(","))
        }
        if (errorFilters.startDate) {
          url.searchParams.set("startDate", errorFilters.startDate.toISOString())
        }
        if (errorFilters.endDate) {
          url.searchParams.set("endDate", errorFilters.endDate.toISOString())
        }
        if (errorData.errorCount === undefined) {
          url.searchParams.set("errorCount", "true")
        }
        if (errorData.warningCount === undefined) {
          url.searchParams.set("warningCount", "true")
        }
        if (errorData.infoCount === undefined) {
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
          errorCount: data.errorCount === undefined ? errorData.errorCount : data.errorCount,
          warningCount:
            data.warningCount === undefined ? errorData.warningCount : data.warningCount,
          infoCount: data.infoCount === undefined ? errorData.infoCount : data.infoCount,
        })
        setIsErrorLoading(false)
      } catch (error: any) {
        if (
          typeof window !== "undefined" &&
          error instanceof DOMException &&
          error.name === "AbortError"
        ) {
          return
        }
        // Also check for abort error without DOMException (for SSR)
        if (error?.name === "AbortError") {
          return
        }
        setIsErrorLoading(false)
        toast({
          title: "Failed to fetch errors",
          description: "Please try again later",
          variant: "destructive",
        })
      }
    }
    fetchErrors()
  }, [errorFilters])

  // Calendar-specific functions
  const fetchScheduledActions = useCallback(
    async (
      silent: boolean = false,
      filters?: { platform?: string; types?: string[]; statuses?: string[] },
    ) => {
      if (!agentData.id) {
        return
      }

      if (calendarFetchAbortRef.current) {
        calendarFetchAbortRef.current.abort()
      }
      const controller = new AbortController()
      calendarFetchAbortRef.current = controller

      try {
        // Only show loading state if not silent
        if (!silent) {
          setCalendarData((prev) => ({ ...prev, isCalendarLoading: true }))
        }

        const startDate = new Date()
        startDate.setDate(startDate.getDate() - 7)
        const endDate = new Date()
        endDate.setDate(endDate.getDate() + 56)

        // Use filters if provided, otherwise use defaults
        const statuses = filters?.statuses ?? ["pending", "scheduled", "approved"]
        const platform = filters?.platform ?? agentData.client ?? undefined
        const types = filters?.types

        // Fetch actions with postAt timestamps - these can be "pending" (auto-scheduled awaiting approval),
        // "scheduled" (approved), or "approved". All should appear in the calendar view.
        const { actions } = await fetchCalendarEntries(
          {
            agentId: agentData.id,
            statuses, // Include pending (auto-scheduled), scheduled (approved), and approved actions by default
            startDate,
            endDate,
            platform,
            types,
            limit: 500,
          },
          { signal: controller.signal },
        )

        setCalendarData((prev) => ({
          ...prev,
          scheduledActions: actions,
          isCalendarLoading: false,
        }))
      } catch (error: any) {
        if (controller.signal.aborted) {
          return
        }
        // Set loading to false first
        setCalendarData((prev) => ({ ...prev, isCalendarLoading: false }))

        // Delay error toast to ensure loading state is updated in UI first
        // This prevents showing error while loading indicators are still visible
        setTimeout(() => {
          toast({
            title: "Failed to load scheduled actions",
            description: "Please refresh the page and try again",
            variant: "destructive",
          })
        }, 100)
      }
    },
    [agentData.client, agentData.id],
  )

  const fetchPendingActions = useCallback(
    async (page: number = 0, append: boolean = false) => {
      if (!agentData.id) {
        return {
          actions: [],
          hasNextPage: false,
          totalCount: 0,
        }
      }

      // Prevent multiple simultaneous calls
      if (isFetchingPendingRef.current) {
        return {
          actions: [],
          hasNextPage: false,
          totalCount: 0,
        }
      }

      isFetchingPendingRef.current = true

      try {
        setCalendarData((prev) => ({ ...prev, isCalendarLoading: true }))

        const { actions, totalCount = 0 } = await fetchCalendarEntries({
          agentId: agentData.id,
          statuses: ["pending"],
          limit: 20,
          offset: page * 20,
          includeCount: true,
        })

        // CRITICAL: Defensive filter to exclude auto-scheduled and scheduled actions
        // Only show agent-generated pending actions (status="pending", postAt=null)
        // Exclude:
        // - Auto-scheduled pending: status="pending", postAt=set
        // - Manually scheduled: status="scheduled", postAt=set
        // - Any action with status !== "pending"
        const filteredActions = actions.filter((action) => {
          // Must be pending status (exclude scheduled, approved, rejected, etc.)
          if (action.status !== "pending") return false
          // Must NOT have postAt set (agent-generated, not auto-scheduled)
          // Auto-scheduled actions have postAt set even though status is pending
          if (action.postAt) return false
          return true
        })

        // Backend already filters by isNull(postAt) when fetching pending without date range
        // So totalCount should be accurate, but we use filteredActions for safety
        const pageCount = Math.ceil(totalCount / 20)

        setCalendarData((prev) => ({
          ...prev,
          pendingActions: append
            ? [
                ...prev.pendingActions.filter(
                  (a) => !filteredActions.some((nextAction: ActionInfo) => nextAction.id === a.id),
                ),
                ...filteredActions,
              ]
            : filteredActions,
          // Backend already filters by postAt IS NULL, so totalCount is accurate
          // But we store filteredActions to ensure no auto-scheduled actions slip through
          totalPendingCount: totalCount,
          hasMorePending: page + 1 < pageCount,
          pendingPage: page,
          isCalendarLoading: false,
        }))

        isFetchingPendingRef.current = false

        return {
          actions,
          hasNextPage: page + 1 < pageCount,
          totalCount,
        }
      } catch (error) {
        // Set loading to false first
        setCalendarData((prev) => ({ ...prev, isCalendarLoading: false }))
        isFetchingPendingRef.current = false

        // Delay error toast to ensure loading state is updated in UI first
        // This prevents showing error while loading indicators are still visible
        setTimeout(() => {
          toast({
            title: "Failed to load pending actions",
            description: "Please refresh the page and try again",
            variant: "destructive",
          })
        }, 100)

        throw error
      }
    },
    [agentData.id],
  )

  const loadMorePendingActions = useCallback(async () => {
    if (!calendarData.hasMorePending) return

    try {
      await fetchPendingActions(calendarData.pendingPage + 1, true)
    } catch (error) {
      // Error already handled in fetchPendingActions
    }
  }, [calendarData.hasMorePending, calendarData.pendingPage, fetchPendingActions])

  const refreshCalendarData = useCallback(async () => {
    await Promise.all([fetchScheduledActions(), fetchPendingActions(0, false)])
  }, [fetchScheduledActions, fetchPendingActions])

  const refreshAgentData = useCallback(async () => {
    try {
      // Fetch the latest agent status from the server
      const res = await fetch(`/api/status?userId=${user.id}`)
      if (!res.ok) {
        throw new Error("Failed to fetch agent status")
      }
      const { status, error } = (await res.json()) as {
        status: AgentStatus[]
        error: string | null
      }
      if (error) {
        throw new Error("Failed to fetch agent status")
      }

      // Find the current agent's status
      const currentAgentStatus = status.find((s) => s.id === agentData.id)
      if (currentAgentStatus) {
        setAgentData((prev) => ({
          ...prev,
          status: currentAgentStatus.status,
          lastActivity: currentAgentStatus.lastActivity,
        }))
      }
    } catch (error) {
      // Silently fail - don't show toast for background refresh
    }
  }, [agentData.id, user.id])

  const updateActionStatus = useCallback(
    (
      actionId: string,
      newStatus: "scheduled" | "rejected" | "pending" | "flagged",
      postAt?: Date,
    ) => {
      if (newStatus === "scheduled" && postAt) {
        // Move from pending to scheduled
        setCalendarData((prev) => {
          const actionToMove = prev.pendingActions.find((a) => a.id === actionId)
          if (!actionToMove) return prev

          const updatedAction = { ...actionToMove, status: newStatus, postAt }

          return {
            ...prev,
            pendingActions: prev.pendingActions.filter((a) => a.id !== actionId),
            scheduledActions: [updatedAction, ...prev.scheduledActions],
            totalPendingCount: Math.max(0, prev.totalPendingCount - 1),
          }
        })
      } else if (newStatus === "pending") {
        // Move from scheduled back to pending
        setCalendarData((prev) => {
          const actionToMove = prev.scheduledActions.find((a) => a.id === actionId)
          if (!actionToMove) return prev

          const updatedAction = { ...actionToMove, status: newStatus, postAt: null }

          // Only add to pendingActions if it meets the filter criteria
          // Must be pending status, have no postAt (agent-generated, not auto-scheduled), and be a post type
          // Engagement actions (reply, comment, like, etc.) should not appear in "Actions to Schedule"
          const shouldAddToPending =
            updatedAction.status === "pending" &&
            !updatedAction.postAt &&
            updatedAction.type === "post"

          return {
            ...prev,
            scheduledActions: prev.scheduledActions.filter((a) => a.id !== actionId),
            // Only add if it meets the "Actions to Schedule" criteria
            pendingActions: shouldAddToPending
              ? [updatedAction, ...prev.pendingActions.filter((a) => a.id !== actionId)]
              : prev.pendingActions.filter((a) => a.id !== actionId),
            totalPendingCount: shouldAddToPending
              ? prev.totalPendingCount + 1
              : Math.max(0, prev.totalPendingCount - 1),
          }
        })
      } else if (newStatus === "rejected" || newStatus === "flagged") {
        // Remove from pending
        setCalendarData((prev) => ({
          ...prev,
          pendingActions: prev.pendingActions.filter((a) => a.id !== actionId),
          totalPendingCount: Math.max(0, prev.totalPendingCount - 1),
        }))
      }

      // Dispatch events for component communication
      window.dispatchEvent(
        new CustomEvent("calendar-action-updated", {
          detail: { actionId, newStatus, postAt },
        }),
      )
    },
    [],
  )

  // Initialize calendar data when agent changes
  useEffect(() => {
    if (agentData.id && activeTab === "calendar") {
      refreshCalendarData()
    }
  }, [agentData.id, activeTab, refreshCalendarData])

  useEffect(() => {
    if (agentData.client) {
      const platformTypes = getPlatformActionTypes(agentData.client)
      setFilters((prev) => {
        const hasInvalidTypes = prev.actionType.some((type) => !platformTypes.includes(type))
        if (hasInvalidTypes) {
          const validTypes = prev.actionType.filter((type) => platformTypes.includes(type))
          return {
            ...prev,
            actionType: validTypes.length > 0 ? validTypes : platformTypes,
          }
        }
        return prev
      })
    }
  }, [agentData.client])

  // Compute user role for access control
  const userRole = user.agencyRole?.role ?? null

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
        setErrors,
        characters,
        setCharacters,
        page,
        setPage,
        limit,
        setLimit,
        prefetchedActions,
        setPrefetchedActions,
        visiblePages,
        setVisiblePages,
        chartData,
        hasNextPage: actionData.countWithFilters
          ? (page + 1) * limit < actionData.countWithFilters
          : false,
        loadNextPage: async () => {
          if (
            actionData.countWithFilters &&
            (page + 1) * limit < actionData.countWithFilters &&
            !isLoading
          ) {
            setPage((prev) => prev + 1)
          }
        },
        refreshActions,
        // Calendar-specific data and functions
        calendarData,
        setCalendarData,
        fetchScheduledActions,
        fetchPendingActions,
        loadMorePendingActions,
        refreshCalendarData,
        updateActionStatus,
        refreshAgentData,
        reviewLinks,
        setReviewLinks,
        isReviewLoading,
        refreshReviewLinks,
        reviewFilters,
        setReviewFilters,
        reviewPagination,
        setReviewPage,
        userRole,
      }}
    >
      {children}
    </agentAnalyticsContext.Provider>
  )
}

export function useAgentAnalytics() {
  const context = useContext(agentAnalyticsContext)
  if (context === undefined) {
    throw new Error("useAgentAnalytics must be used within an AgentAnalyticsProvider")
  }
  return context
}
