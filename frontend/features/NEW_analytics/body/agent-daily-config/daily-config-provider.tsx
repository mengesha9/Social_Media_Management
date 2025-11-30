"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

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

  // Sync with agentData when it changes (initial load or after save)
  useEffect(() => {
    const character = agentData?.character as any
    const dailyTopicsData = character?.dailyTopics

    if (dailyTopicsData && typeof dailyTopicsData === 'object') {
      // Support both old format (topics: string[], expiresAt: string) and new format (topics: Array<{topic, expiresAt}>)
      if (dailyTopicsData.topics && Array.isArray(dailyTopicsData.topics)) {
        const now = new Date()
        
        // Check if it's old format (array of strings) or new format (array of objects)
        if (dailyTopicsData.topics.length > 0 && typeof dailyTopicsData.topics[0] === 'string') {
          // Old format: migrate to new format
          const oldTopics = dailyTopicsData.topics as string[]
          const oldExpiresAt = dailyTopicsData.expiresAt as string
          const expiryDate = new Date(oldExpiresAt)
          
          if (now <= expiryDate) {
            // Convert old format to new format
            const newTopics: TopicWithExpiration[] = oldTopics.map(topic => ({
              topic,
              expiresAt: oldExpiresAt,
            }))
            setLocalTopics(newTopics)
          } else {
            // All topics expired
            setLocalTopics([])
            // Auto-clear expired topics
            if (agentData?.id) {
              fetchWithAuthClient(
                `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/daily-topics/${agentData.id}`,
                { method: "DELETE" }
              ).catch(() => {})
            }
          }
        } else {
          // New format: array of {topic, expiresAt}
          const topicsWithExpiration = dailyTopicsData.topics as TopicWithExpiration[]
          const now = new Date()
          
          // Filter out expired topics
          const activeTopics = topicsWithExpiration.filter((item) => {
            const expiryDate = new Date(item.expiresAt)
            return now <= expiryDate
          })
          
          if (activeTopics.length !== topicsWithExpiration.length) {
            // Some topics expired, update with only active ones
            setLocalTopics(activeTopics)
            // If all expired, auto-clear
            if (activeTopics.length === 0 && agentData?.id) {
              fetchWithAuthClient(
                `${process.env.NEXT_PUBLIC_GO_API_URL}/agent/daily-topics/${agentData.id}`,
                { method: "DELETE" }
              ).catch(() => {})
            }
          } else {
            setLocalTopics(activeTopics)
          }
        }
      }
    } else {
      // No topics in agentData
      setLocalTopics([])
    }
  }, [agentData?.character, agentData?.id])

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
