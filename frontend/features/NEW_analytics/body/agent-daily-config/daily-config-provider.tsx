"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

interface DailyConfigContextType {
  // Current topics (both saved and unsaved)
  localTopics: string[]
  setLocalTopics: (topics: string[]) => void
  // Whether topics have been saved
  expiresAt: string | null
  setExpiresAt: (expiresAt: string | null) => void
}

const DailyConfigContext = createContext<DailyConfigContextType | undefined>(undefined)

export function DailyConfigProvider({ children }: { children: ReactNode }) {
  const { agentData } = useAgentAnalytics()
  const [localTopics, setLocalTopics] = useState<string[]>([])
  const [expiresAt, setExpiresAt] = useState<string | null>(null)

  // Sync with agentData when it changes (initial load or after save)
  useEffect(() => {
    const character = agentData?.character as any
    const dailyTopicsData = character?.dailyTopics

    if (dailyTopicsData && typeof dailyTopicsData === 'object') {
      if (dailyTopicsData.topics && Array.isArray(dailyTopicsData.topics)) {
        setLocalTopics(dailyTopicsData.topics)
        setExpiresAt(dailyTopicsData.expiresAt)

        // Check if topics have expired
        const now = new Date()
        const expiryDate = new Date(dailyTopicsData.expiresAt)
        if (now > expiryDate) {
          // Topics expired, clear local state
          setLocalTopics([])
          setExpiresAt(null)
        }
      }
    } else {
      // No topics in agentData
      setLocalTopics([])
      setExpiresAt(null)
    }
  }, [agentData?.character])

  return (
    <DailyConfigContext.Provider
      value={{
        localTopics,
        setLocalTopics,
        expiresAt,
        setExpiresAt,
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
