"use client"

import { trpc } from "@/lib/trpc/react"
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react"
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

// Helper function to create a stable key from topics array
function getTopicsKey(topics: TopicWithExpiration[]): string {
  return topics
    .map((t) => `${t.topic}:${t.expiresAt}`)
    .sort()
    .join("|")
}

export function DailyConfigProvider({ children }: { children: ReactNode }) {
  const { agentData } = useAgentAnalytics()
  const [localTopics, setLocalTopics] = useState<TopicWithExpiration[]>([])
  const prevTopicsKeyRef = useRef<string>("")
  const prevIsLoadingRef = useRef<boolean>(true)

  const { data: fetchedTopics = [], isLoading } = trpc.agent.getDailyTopics.useQuery(
    { agentId: agentData?.id || "" },
    { enabled: !!agentData?.id },
  )

  // Sync with fetched data - only update when content actually changes
  useEffect(() => {
    // Don't process if still loading
    if (isLoading) {
      prevIsLoadingRef.current = true
      return
    }

    const now = new Date()
    // Filter out expired topics
    const activeTopics = (fetchedTopics || []).filter((item) => {
      const expiryDate = new Date(item.expiresAt)
      return now <= expiryDate
    })
    const newKey = getTopicsKey(activeTopics)

    // Only update if the content actually changed
    if (newKey !== prevTopicsKeyRef.current) {
      prevTopicsKeyRef.current = newKey
      setLocalTopics(activeTopics)
    }

    prevIsLoadingRef.current = false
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
