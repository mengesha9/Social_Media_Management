"use client"

import { trpc } from "@/lib/trpc/react"
import { createContext, ReactNode, useContext, useEffect, useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

export type TopicWithExpiration = {
  topic: string
  expiresAt: string
}

interface DailyConfigContextType {
  // Current topics with expiration dates (both saved and unsaved)
  localTopics: TopicWithExpiration[]
  setLocalTopics: (topics: TopicWithExpiration[]) => void
}

const DailyConfigContext = createContext<DailyConfigContextType | undefined>(undefined)

export function DailyConfigProvider({ children }: { children: ReactNode }) {
  const { agentData } = useAgentAnalytics()
  const [localTopics, setLocalTopics] = useState<TopicWithExpiration[]>([])

  const { data: fetchedTopics = [], isLoading } = trpc.agent.getDailyTopics.useQuery(
    { agentId: agentData?.id || "" },
    { enabled: !!agentData?.id },
  )

  // Sync with fetched data
  useEffect(() => {
    if (!isLoading && fetchedTopics) {
      const now = new Date()
      // Filter out expired topics
      const activeTopics = fetchedTopics.filter((item) => {
        const expiryDate = new Date(item.expiresAt)
        return now <= expiryDate
      })
      setLocalTopics(activeTopics)
    }
  }, [fetchedTopics, isLoading])

  return (
    <DailyConfigContext.Provider
      value={{
        localTopics,
        setLocalTopics,
      }}
    >
      {children}
    </DailyConfigContext.Provider>
  )
}

export function useDailyConfig() {
  const context = useContext(DailyConfigContext)
  if (context === undefined) {
    throw new Error("useDailyConfig must be used within a DailyConfigProvider")
  }
  return context
}
