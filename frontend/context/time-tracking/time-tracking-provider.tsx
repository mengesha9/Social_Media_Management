"use client"

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { useAgentStatus } from '@/context/agent-status/agent-status-provider'

// Constants to avoid magic numbers and improve maintainability
const TIME_CONSTANTS = {
  SESSION_SAVE_INTERVAL: 5000, // 5 seconds
  SESSION_RECOVERY_THRESHOLD: 5 * 60 * 1000, // 5 minutes
  WEEKLY_RESET_THRESHOLD: 7 * 24 * 60 * 60 * 1000, // 7 days
  MAX_SESSION_DURATION: 86400, // 24 hours in seconds
  MAX_ACCUMULATED_TIME: 1000000, // Max ~277 hours in seconds
} as const

interface TimeTrackingContextType {
  getWeeklyHours: (agentId: string) => number
  getCurrentSessionTime: (agentId: string) => { time: string; hours: number }
  saveSessionTime: (agentId: string, sessionSeconds: number) => void
  restoreInterruptedSessions: () => void
}

const TimeTrackingContext = createContext<TimeTrackingContextType | null>(null)

export const useTimeTracking = () => {
  const context = useContext(TimeTrackingContext)
  if (!context) {
    throw new Error('useTimeTracking must be used within a TimeTrackingProvider')
  }
  return context
}

interface TimeTrackingProviderProps {
  children: React.ReactNode
}

export const TimeTrackingProvider = ({ children }: TimeTrackingProviderProps) => {
  const { agentStatus } = useAgentStatus()
  const [accumulatedTime, setAccumulatedTime] = useState<Record<string, number>>({})
  const [isInitialized, setIsInitialized] = useState(false)
  const restorationLock = useRef<Set<string>>(new Set())
  const saveIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize accumulated time from localStorage on mount
  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      const stored = localStorage.getItem('agentAccumulatedTime')
      console.log('[TimeTracking] Initializing from localStorage:', stored)
      
      if (stored) {
        const parsed = JSON.parse(stored)
        if (typeof parsed === 'object' && parsed !== null) {
          // Check if data should be reset (older than 7 days)
          const weekAgo = Date.now() - TIME_CONSTANTS.WEEKLY_RESET_THRESHOLD
          const weeklyData = localStorage.getItem('agentAccumulatedTimeLastReset')
          const lastReset = weeklyData ? parseInt(weeklyData) : Date.now()
          
          if (lastReset < weekAgo) {
            console.log('[TimeTracking] Resetting weekly data - older than 7 days')
            localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
            localStorage.removeItem('agentAccumulatedTime')
            // Clean up session data
            Object.keys(localStorage).forEach(key => {
              if (key.startsWith('agent-session-')) {
                localStorage.removeItem(key)
              }
            })
            setAccumulatedTime({})
          } else {
            // Validate and load data
            const validated: Record<string, number> = {}
            for (const [key, value] of Object.entries(parsed)) {
              if (typeof value === 'number' && value >= 0 && value < TIME_CONSTANTS.MAX_ACCUMULATED_TIME) {
                validated[key] = value
              }
            }
            setAccumulatedTime(validated)
            console.log('[TimeTracking] Loaded accumulated time:', validated)
          }
        }
      }
      
      // Set last reset time if not exists
      if (!localStorage.getItem('agentAccumulatedTimeLastReset')) {
        localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
      }
    } catch (error) {
      console.error('[TimeTracking] Error loading from localStorage:', error)
      localStorage.removeItem('agentAccumulatedTime')
    }
    
    setIsInitialized(true)
  }, [])

  // Save accumulated time to localStorage whenever it changes
  const saveToLocalStorage = useCallback((data: Record<string, number>) => {
    if (typeof window === 'undefined') return
    
    try {
      localStorage.setItem('agentAccumulatedTime', JSON.stringify(data))
      // Dispatch event for any external listeners
      window.dispatchEvent(new CustomEvent('agentAccumulatedTimeUpdated'))
      console.log('[TimeTracking] Saved to localStorage:', data)
    } catch (error) {
      console.error('[TimeTracking] Error saving to localStorage:', error)
    }
  }, [])

  // Restore interrupted sessions - called once on initialization
  const restoreInterruptedSessions = useCallback(() => {
    if (typeof window === 'undefined' || !isInitialized || !agentStatus) return

    console.log('[TimeTracking] Restoring interrupted sessions...')
    
    // Get all session keys
    const sessionKeys = Object.keys(localStorage).filter(key => 
      key.startsWith('agent-session-')
    )
    
    const recoveryThreshold = Date.now() - TIME_CONSTANTS.SESSION_RECOVERY_THRESHOLD
    let hasUpdates = false
    const updates: Record<string, number> = {}

    for (const sessionKey of sessionKeys) {
      try {
        const sessionData = localStorage.getItem(sessionKey)
        if (!sessionData) continue

        const parsed = JSON.parse(sessionData)
        const { agentId, startTime, lastSeen } = parsed
        
        if (!agentId || !startTime || !lastSeen) continue

        // CRITICAL FIX: Only restore sessions for agents that are NOT currently running
        const currentAgent = agentStatus.find(agent => agent.id === agentId)
        const isCurrentlyRunning = currentAgent?.status === 'running'
        
        if (isCurrentlyRunning) {
          console.log(`[TimeTracking] Skipping restoration for agent ${agentId} - currently running`)
          // Keep the session data for the running agent, don't clean it up
          continue
        }

        // Check if session was recent
        const lastSeenTime = new Date(lastSeen).getTime()
        if (lastSeenTime > recoveryThreshold) {
          const sessionSeconds = Math.floor((lastSeenTime - new Date(startTime).getTime()) / 1000)
          
          if (sessionSeconds > 0 && sessionSeconds < TIME_CONSTANTS.MAX_SESSION_DURATION) {
            updates[agentId] = (updates[agentId] || 0) + sessionSeconds
            hasUpdates = true
            console.log(`[TimeTracking] Restored ${sessionSeconds}s for stopped agent ${agentId}`)
          }
        }
        
        // Clean up session data only for stopped agents
        localStorage.removeItem(sessionKey)
      } catch (error) {
        console.error('[TimeTracking] Error restoring session:', sessionKey, error)
        localStorage.removeItem(sessionKey)
      }
    }

    // Apply updates if any
    if (hasUpdates) {
      setAccumulatedTime(prev => {
        const updated = { ...prev }
        for (const [agentId, additionalSeconds] of Object.entries(updates)) {
          updated[agentId] = (updated[agentId] || 0) + additionalSeconds
        }
        saveToLocalStorage(updated)
        return updated
      })
    }
  }, [isInitialized, saveToLocalStorage, agentStatus])

  // Restore sessions when both initialized and agent status is available
  useEffect(() => {
    if (isInitialized && agentStatus) {
      restoreInterruptedSessions()
    }
  }, [isInitialized, agentStatus, restoreInterruptedSessions])

  // Save session time (called when stopping agents)
  const saveSessionTime = useCallback((agentId: string, sessionSeconds: number) => {
    if (sessionSeconds <= 0) return

    console.log(`[TimeTracking] Saving ${sessionSeconds} seconds for agent ${agentId}`)
    
    setAccumulatedTime(prev => {
      const updated = {
        ...prev,
        [agentId]: (prev[agentId] || 0) + sessionSeconds
      }
      saveToLocalStorage(updated)
      return updated
    })
  }, [saveToLocalStorage])

  // Get current session time for an agent
  const getCurrentSessionTime = useCallback((agentId: string) => {
    const agent = agentStatus?.find(a => a.id === agentId)
    
    if (agent && agent.status === 'running' && agent.lastActivity) {
      const startTime = new Date(agent.lastActivity)
      const now = new Date()
      const diffMs = now.getTime() - startTime.getTime()

      const hours = Math.floor(diffMs / (1000 * 60 * 60))
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000)
      const totalHours = diffMs / (1000 * 60 * 60)

      const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      
      return { time: timeString, hours: totalHours }
    }

    return { time: '00:00:00', hours: 0 }
  }, [agentStatus])

  // Get weekly hours for an agent (accumulated + current session)
  const getWeeklyHours = useCallback((agentId: string) => {
    const accumulatedSeconds = accumulatedTime[agentId] || 0
    const accumulatedHours = accumulatedSeconds / 3600
    
    // Add current session if running
    const agent = agentStatus?.find(a => a.id === agentId)
    if (agent && agent.status === 'running' && agent.lastActivity) {
      const startTime = new Date(agent.lastActivity)
      const now = new Date()
      const sessionHours = (now.getTime() - startTime.getTime()) / (1000 * 60 * 60)
      const total = accumulatedHours + sessionHours
      
      console.log(`[TimeTracking] getWeeklyHours for ${agentId}: accumulated=${accumulatedHours.toFixed(3)}h, session=${sessionHours.toFixed(3)}h, total=${total.toFixed(3)}h`)
      
      return Math.max(0.01, total)
    }
    
    console.log(`[TimeTracking] getWeeklyHours for ${agentId}: accumulated=${accumulatedHours.toFixed(3)}h (stopped)`)
    return accumulatedHours > 0 ? accumulatedHours : 0
  }, [accumulatedTime, agentStatus])

  // Save session data periodically for running agents - FIXED: Removed accumulatedTime dependency
  useEffect(() => {
    if (!agentStatus) return

    // Clear existing interval to prevent memory leaks
    if (saveIntervalRef.current) {
      clearInterval(saveIntervalRef.current)
    }

    const saveSessionData = () => {
      const runningAgents = agentStatus.filter(agent => 
        agent.status === 'running' && agent.lastActivity
      )

      for (const agent of runningAgents) {
        // Get current accumulated time from state at time of save
        const currentAccumulated = accumulatedTime[agent.id] || 0
        
        const sessionData = {
          agentId: agent.id,
          startTime: agent.lastActivity,
          lastSeen: new Date().toISOString(),
          accumulatedTime: currentAccumulated
        }
        
        try {
          localStorage.setItem(`agent-session-${agent.id}`, JSON.stringify(sessionData))
        } catch (error) {
          console.error('[TimeTracking] Error saving session data:', error)
        }
      }

      // Clean up session data for stopped agents
      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('agent-session-')) {
          const agentId = key.replace('agent-session-', '')
          const isRunning = runningAgents.some(agent => agent.id === agentId)
          if (!isRunning) {
            localStorage.removeItem(key)
          }
        }
      })
    }

    // Save immediately and then every 5 seconds
    saveSessionData()
    saveIntervalRef.current = setInterval(saveSessionData, TIME_CONSTANTS.SESSION_SAVE_INTERVAL)
    
    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current)
        saveIntervalRef.current = null
      }
    }
  }, [agentStatus]) // Removed accumulatedTime dependency to prevent excessive re-renders

  // Update session data when accumulated time changes (separate effect for performance)
  useEffect(() => {
    // This effect only runs when accumulated time changes, not on every agent status update
    // It doesn't create intervals, just updates the session data if needed
    if (!agentStatus) return

    const runningAgents = agentStatus.filter(agent => 
      agent.status === 'running' && agent.lastActivity
    )

    // Update session data for running agents with new accumulated time
    for (const agent of runningAgents) {
      const currentAccumulated = accumulatedTime[agent.id] || 0
      
      try {
        const existingData = localStorage.getItem(`agent-session-${agent.id}`)
        if (existingData) {
          const parsed = JSON.parse(existingData)
          const updatedData = {
            ...parsed,
            accumulatedTime: currentAccumulated,
            lastSeen: new Date().toISOString()
          }
          localStorage.setItem(`agent-session-${agent.id}`, JSON.stringify(updatedData))
        }
      } catch (error) {
        console.error('[TimeTracking] Error updating session accumulated time:', error)
      }
    }
  }, [accumulatedTime, agentStatus])

  // Debug utilities (available in development)
  useEffect(() => {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      // @ts-ignore - Make function available in development
      window.debugTimeTracking = () => {
        console.log('[TimeTracking] Debug info:', {
          accumulatedTime,
          agentStatus: agentStatus?.map(a => ({ id: a.id, status: a.status, lastActivity: a.lastActivity })),
          localStorage: {
            accumulated: localStorage.getItem('agentAccumulatedTime'),
            sessions: Object.keys(localStorage).filter(k => k.startsWith('agent-session-')).map(k => ({
              key: k,
              data: localStorage.getItem(k)
            }))
          }
        })
      }
      
      // @ts-ignore - Make function available in development
      window.resetTimeTracking = () => {
        setAccumulatedTime({})
        localStorage.removeItem('agentAccumulatedTime')
        localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith('agent-session-')) {
            localStorage.removeItem(key)
          }
        })
        console.log('[TimeTracking] All time tracking data has been reset')
      }
    }
  }, [accumulatedTime, agentStatus])

  const contextValue: TimeTrackingContextType = {
    getWeeklyHours,
    getCurrentSessionTime,
    saveSessionTime,
    restoreInterruptedSessions
  }

  return (
    <TimeTrackingContext.Provider value={contextValue}>
      {children}
    </TimeTrackingContext.Provider>
  )
} 