"use client"
import { UserInfo } from "@/types/user"
import { actionsTable, elizaAgentTable, InferSelectModel } from "@squib/db"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"
import { parseSupabasePayload, RealtimePayload } from "./utils"
import { createClient } from "@/lib/supabase/client"

type AgentInfoForAnalytics = InferSelectModel<typeof elizaAgentTable> & {
  actions: InferSelectModel<typeof actionsTable>[]
}

const agentAnalyticsContext = createContext({
  agentData: {} as AgentInfoForAnalytics,
  setAgentData: (
    updater:
      | AgentInfoForAnalytics
      | ((prev: AgentInfoForAnalytics) => AgentInfoForAnalytics)
  ) => {},
  actions: [] as AgentInfoForAnalytics["actions"],
  setActions: (
    actions:
      | AgentInfoForAnalytics["actions"]
      | ((
          prev: AgentInfoForAnalytics["actions"]
        ) => AgentInfoForAnalytics["actions"])
  ) => {},
  user: {} as UserInfo,
  activeTab: "actions" as "actions" | "settings",
  setActiveTab: (tab: "actions" | "settings") => {},
})

export default function AnalyticsProvider({
  children,
  userInfo,
  agentInfo,
}: {
  children: React.ReactNode
  userInfo: UserInfo
  agentInfo: AgentInfoForAnalytics
}) {
  const [actions, setActions] = useState<AgentInfoForAnalytics["actions"]>(
    agentInfo.actions
  )
  const [agentData, setAgentData] = useState<AgentInfoForAnalytics>(agentInfo)
  const [user, setUser] = useState<UserInfo>(userInfo)
  const [activeTab, setActiveTab] = useState<"actions" | "settings">("actions")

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
          filter: `agent_id=eq.${agentInfo.id}`,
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
          filter: `agent_id=eq.${agentInfo.id}`,
        },
        (payload: RealtimePayload) => handleRealtimeUpdate(payload)
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [agentInfo.id, supabase, handleRealtimeInsert, handleRealtimeUpdate])

  return (
    <agentAnalyticsContext.Provider
      value={{
        agentData,
        setAgentData,
        actions,
        setActions,
        user: userInfo,
        activeTab,
        setActiveTab,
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
