"use client"
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react"
import { useToast } from "./use-toast"

interface AgentAnalyticsData {
  id: string
  bio: string
  name: string
  clients: string[]
  postingRateMin: string
  postingRateMax: string
  isRunning: boolean
}

interface AgentActivityFiltersType {
  actionType: string[]
}

interface AgentAnalyticsContextType {
  data: AgentAnalyticsData | null
  error: string | null
  approveTweet: (tweetId: string) => Promise<void>
  rejectTweet: (tweetId: string) => Promise<void>
  actions: any[]
  loadMoreActions: () => Promise<void>
  hasMoreActions: boolean
  isLoadingMore: boolean
  filters: AgentActivityFiltersType
  setFilters: (filters: AgentActivityFiltersType) => void
  startAgent: () => Promise<void>
  stopAgent: () => Promise<void>
}

const AgentAnalyticsContext = createContext<
  AgentAnalyticsContextType | undefined
>(undefined)

interface AgentAnalyticsProviderProps {
  children: ReactNode
  id: string
}

const BASE_URL = "http://localhost:8080"

export function AgentAnalyticsProvider({
  children,
  id,
}: AgentAnalyticsProviderProps) {
  const [agentData, setAgentData] = useState<any | null>(null)
  const [actions, setActions] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)
  const { toast } = useToast()
  const [lastDoc, setLastDoc] = useState<any>(null)
  const [hasMoreActions, setHasMoreActions] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [filters, setFilters] = useState<AgentActivityFiltersType>({
    actionType: ["like", "reply", "post", "retweet"], // Default to showing all
  })

  const approveTweet = async (tweetId: string) => {
    const res = await fetch(`${BASE_URL}/tweets/pending/${tweetId}/approve`, {
      method: "POST",
      headers: {
        "X-Agent-ID": id,
      },
    })

    if (!res.ok) {
      toast({
        title: "Error approving tweet",
        description: "Internal server error",
        variant: "destructive",
      })

      return
    }
  }

  const rejectTweet = async (tweetId: string) => {}

  const loadMoreActions = async () => {}

  const startAgent = async () => {}

  const stopAgent = async () => {
    const response = await fetch(
      `http://agents.localhost.com:8080/user/agent/${id}/stop`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      }
    )

    if (!response.ok) {
      toast({
        title: "Error stopping agent",
        description: "Internal server error",
        variant: "destructive",
      })
    }

    if (!response.ok) {
      throw new Error(`Failed to stop agent: ${response.statusText}`)
    }
  }

  const filteredActions = actions.filter((action) =>
    filters.actionType.includes(action.type)
  )

  return (
    <AgentAnalyticsContext.Provider
      value={{
        data: agentData,
        actions: filteredActions,
        error,
        approveTweet,
        rejectTweet,
        loadMoreActions,
        hasMoreActions,
        isLoadingMore,
        filters,
        setFilters,
        startAgent,
        stopAgent,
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
