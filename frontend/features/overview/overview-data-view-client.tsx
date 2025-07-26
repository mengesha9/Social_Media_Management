"use client"

import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { CharacterEvolution } from "@/fetches/agent/getCharacterEvolution"
import { ActionInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { CheckCircleIcon, ZapIcon, UsersIcon } from "lucide-react"
import { StatDisplay } from "@/components/ui/stat-display"
import { AgentProfileCard } from "./components/agent-profile-card"
import { DailyReportCardClient } from "./components/daily-report-card-client"
import { TimeTrackerCard } from "./components/time-tracker-card"
import { EvolutionCardWrapper } from "./components/evolution-card-wrapper"
import { RecentActionsCard } from "./components/recent-actions-card"
import { CalendarViewCard } from "./components/calendar-view-card"
import { ActiveAgentsCard } from "./components/active-agents-card"
import { OnboardingStepsCard } from "./components/onboarding-steps-card"
import { useState, useCallback, useMemo, useEffect } from "react"
import { 
  AgentProfileCardSkeleton, 
  TimeTrackerCardSkeleton, 
  EvolutionCardSkeleton, 
  RecentActionsCardSkeleton, 
  CalendarViewCardSkeleton,
  DailyReportCardSkeleton 
} from "./components/skeleton-cards"

interface OverviewDataViewInnerProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
  recentActions: { thisPeriod: ActionInfo[]; lastPeriod: ActionInfo[] }
  userWithAgents?: UserInfo<{ withAgents: true; withCredentials: true }> | null
  calendarEvents?: Array<{
    id: string
    title: string
    startTime: Date
    endTime: Date
    type: "post" | "reply" | "quote" | "repost" | "like" | "sync" | "report" | "task"
    agentId?: string
    platform?: "twitter" | "instagram" | "linkedin"
  }>
  agentEvolutionData?: Record<string, CharacterEvolution[]>
  children?: React.ReactNode
}

export const OverviewDataViewClient = ({
  user,
  recentActions,
  calendarEvents = [],
  agentEvolutionData = {},
  children,
}: OverviewDataViewInnerProps) => {
  const { agentStatus, handleStartAgent, handleStopAgent } = useAgentStatus()
  const [currentAgentIndex, setCurrentAgentIndex] = useState(0)
  
  // Check if we're in the initial loading state
  const isInitialLoading = agentStatus === null
  // Track accumulated time per agent (agentId -> accumulated seconds)
  // Initialize from localStorage with validation
  const [agentAccumulatedTime, setAgentAccumulatedTime] = useState<Record<string, number>>({})
  
  // Load from localStorage after mount to avoid hydration issues
  useEffect(() => {
    console.log('[TimeTracking] Component mounted')
    
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('agentAccumulatedTime')
        console.log('[TimeTracking] Loading from localStorage after mount:', stored)
        
        if (stored) {
          const parsed = JSON.parse(stored)
          // Validate the data structure
          if (typeof parsed === 'object' && parsed !== null) {
            // Clean up old data (remove entries older than 7 days)
            const weekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000)
            const weeklyData = localStorage.getItem('agentAccumulatedTimeLastReset')
            const lastReset = weeklyData ? parseInt(weeklyData) : Date.now()
            
            console.log('[TimeTracking] Last reset:', new Date(lastReset).toISOString())
            
            if (lastReset < weekAgo) {
              // Reset weekly data
              console.log('[TimeTracking] Resetting weekly data - older than 7 days')
              localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
              localStorage.removeItem('agentAccumulatedTime')
              return
            }
            
            // Validate each entry is a number
            const validated: Record<string, number> = {}
            for (const [key, value] of Object.entries(parsed)) {
              if (typeof value === 'number' && value >= 0 && value < 1000000) { // Max ~277 hours
                validated[key] = value
                console.log(`[TimeTracking] Loaded agent ${key}: ${value} seconds (${(value/3600).toFixed(2)} hours)`)
              }
            }
            setAgentAccumulatedTime(validated)
          }
        } else {
          console.log('[TimeTracking] No localStorage data found')
        }
      } catch (error) {
        console.error('[TimeTracking] Error loading from localStorage:', error)
        // Clear corrupted data
        localStorage.removeItem('agentAccumulatedTime')
      }
    }
  }, []) // Only run once on mount

  // Sort agents by status hierarchy: running → stopped → draft
  const sortedAgents = useMemo(() => {
    if (!user.agents) return []

    return [...user.agents].sort((a, b) => {
      // Get status for each agent
      const statusA = a.isDraft
        ? "draft"
        : agentStatus?.find((s) => s.id === a.id)?.status || "stopped"
      const statusB = b.isDraft
        ? "draft"
        : agentStatus?.find((s) => s.id === b.id)?.status || "stopped"

      // Define priority (lower number = higher priority)
      const getPriority = (status: string) => {
        switch (status) {
          case "running":
            return 0
          case "starting":
            return 1
          case "stopped":
            return 2
          case "draft":
            return 3
          default:
            return 4
        }
      }

      return getPriority(statusA) - getPriority(statusB)
    })
  }, [user.agents, agentStatus])

  const allAgents = sortedAgents

  const totalAgents = allAgents.length
  const approvedActions = recentActions.thisPeriod.filter(
    (action) => action.status === "approved",
  ).length
  const totalActions = recentActions.thisPeriod.length
  const runningAgentsCount = agentStatus?.filter((agent) => agent.status === "running").length || 0

  // Get current agent from all agents (including drafts)
  const currentAgent = allAgents[currentAgentIndex]
  const currentAgentStatus = currentAgent?.isDraft
    ? ("draft" as const)
    : agentStatus?.find((a) => a.id === currentAgent?.id)?.status || "stopped"

  // Get actions for current agent only, sorted by most recent
  const currentAgentActions = currentAgent
    ? recentActions.thisPeriod
        .filter((action) => action.agentId === currentAgent.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : []

  const handlePreviousAgent = useCallback(() => {
    setCurrentAgentIndex((prev) => Math.max(0, prev - 1))
  }, [])

  const handleNextAgent = useCallback(() => {
    setCurrentAgentIndex((prev) => Math.min(allAgents.length - 1, prev + 1))
  }, [allAgents.length])

  const handleTimeTrackerStart = useCallback(() => {
    if (currentAgent && !currentAgent.isDraft) {
      console.log(`[TimeTracking] Starting agent ${currentAgent.id}`)
      console.log('[TimeTracking] Current accumulated time:', agentAccumulatedTime[currentAgent.id] || 0)
      console.log('[TimeTracking] Current localStorage:', localStorage.getItem('agentAccumulatedTime'))
      handleStartAgent(currentAgent.id)
    }
  }, [currentAgent, handleStartAgent, agentAccumulatedTime])

  const handleTimeTrackerStop = useCallback(() => {
    if (currentAgent && !currentAgent.isDraft) {
      console.log(`[TimeTracking] Stopping agent ${currentAgent.id}`)
      
      // Save accumulated time before stopping
      const agent = agentStatus?.find((a) => a.id === currentAgent.id)
      console.log('[TimeTracking] Agent status:', agent?.status, 'Last activity:', agent?.lastActivity)
      
      // Calculate session time if we have lastActivity (regardless of current status)
      if (agent && agent.lastActivity) {
        const startTime = new Date(agent.lastActivity)
        const now = new Date()
        const sessionSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000)
        
        console.log('[TimeTracking] Session duration:', sessionSeconds, 'seconds')
        
        // Use functional update to ensure we have the latest state
        setAgentAccumulatedTime(prev => {
          const currentAccumulated = prev[currentAgent.id] || 0
          const newTotal = currentAccumulated + sessionSeconds
          
          console.log('[TimeTracking] Previous accumulated:', currentAccumulated, 'New total:', newTotal)
          
          const updated = {
            ...prev,
            [currentAgent.id]: newTotal
          }
          
          // Save to localStorage with error handling
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('agentAccumulatedTime', JSON.stringify(updated))
              console.log('[TimeTracking] Saved to localStorage:', updated)
              
              // Update last reset time if not set
              if (!localStorage.getItem('agentAccumulatedTimeLastReset')) {
                localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
              }
            } catch (error) {
              console.error('[TimeTracking] Error saving to localStorage:', error)
            }
          }
          
          return updated
        })
      } else {
        console.log('[TimeTracking] No lastActivity, skipping accumulation')
      }
      
      // Stop the agent
      handleStopAgent(currentAgent.id)
    }
  }, [currentAgent, handleStopAgent, agentStatus])

  // Calculate work time for the current agent
  const calculateWorkTime = useCallback(() => {
    if (!currentAgent || currentAgent.isDraft) return { time: "00:00:00", hours: 0 }

    const agent = agentStatus?.find((a) => a.id === currentAgent.id)

    // For now, we'll track time for this session only
    // In the future, this should come from a proper session tracking system
    if (agent && agent.status === "running" && agent.lastActivity) {
      // lastActivity is updated when agent starts, so we calculate from there
      const startTime = new Date(agent.lastActivity)
      const now = new Date()
      const diffMs = now.getTime() - startTime.getTime()

      // Convert to hours, minutes, and seconds
      const hours = Math.floor(diffMs / (1000 * 60 * 60))
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000)
      const totalHours = diffMs / (1000 * 60 * 60)

      // Format time as HH:MM:SS
      const timeString = `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`

      return { time: timeString, hours: totalHours }
    }

    // For stopped agents, show 0 time (no session active)
    return { time: "00:00:00", hours: 0 }
  }, [currentAgent, agentStatus])

  const { time: workTime, hours: hoursWorked } = calculateWorkTime()
  
  // Calculate weekly hours for the current agent
  const calculateWeeklyHours = useCallback(() => {
    if (!currentAgent || currentAgent.isDraft) {
      console.log('[TimeTracking] calculateWeeklyHours: No current agent or is draft')
      return 0
    }
    
    // Get accumulated time for this agent (in seconds)
    const accumulatedSeconds = agentAccumulatedTime[currentAgent.id] || 0
    const accumulatedHours = accumulatedSeconds / 3600
    
    console.log(`[TimeTracking] calculateWeeklyHours for ${currentAgent.id}:`)
    console.log('  - Accumulated seconds:', accumulatedSeconds)
    console.log('  - Accumulated hours:', accumulatedHours.toFixed(2))
    
    // Always add current session time if running
    // This ensures we show the correct total even during state transitions
    const agent = agentStatus?.find((a) => a.id === currentAgent.id)
    if (agent && agent.status === "running" && agent.lastActivity) {
      const startTime = new Date(agent.lastActivity)
      const now = new Date()
      const sessionHours = (now.getTime() - startTime.getTime()) / (1000 * 60 * 60)
      const total = accumulatedHours + sessionHours
      
      console.log('  - Agent is running, session hours:', sessionHours.toFixed(2))
      console.log('  - Total hours:', total.toFixed(2))
      
      return Math.max(0.01, total) // Ensure minimum display of 0.01
    }
    
    // If stopped, return accumulated time (with minimum for display)
    console.log('  - Agent is stopped, returning accumulated hours:', accumulatedHours.toFixed(2))
    return accumulatedHours > 0 ? accumulatedHours : 0
  }, [currentAgent, agentStatus, agentAccumulatedTime])
  
  const weeklyHours = calculateWeeklyHours()
  
  // Log state changes
  useEffect(() => {
    if (currentAgent) {
      console.log('[TimeTracking] State update:', {
        agentId: currentAgent.id,
        agentName: currentAgent.name,
        weeklyHours: weeklyHours.toFixed(2),
        accumulatedTime: agentAccumulatedTime[currentAgent.id] || 0,
        status: agentStatus?.find(a => a.id === currentAgent.id)?.status || 'unknown'
      })
    }
  }, [weeklyHours, currentAgent, agentAccumulatedTime, agentStatus])
  
  // Utility to reset weekly data (can be called from console for debugging)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // @ts-ignore - Make function available in development
      window.resetAgentWeeklyHours = () => {
        setAgentAccumulatedTime({})
        localStorage.removeItem('agentAccumulatedTime')
        localStorage.setItem('agentAccumulatedTimeLastReset', Date.now().toString())
        console.log('[TimeTracking] Agent weekly hours have been reset')
      }
      
      // @ts-ignore - Make function available in development
      window.debugTimeTracking = () => {
        console.log('[TimeTracking] Debug info:', {
          localStorage: localStorage.getItem('agentAccumulatedTime'),
          state: agentAccumulatedTime,
          currentAgent: currentAgent?.id,
          weeklyHours
        })
      }
    }
  }, [agentAccumulatedTime, currentAgent, weeklyHours])

  return (
    <div className="space-y-4">
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-3 p-3 md:p-4">
          {!currentAgent || currentAgent.isDraft || !currentAgent.credentials ? (
            <>
              {!currentAgent ? (
                // No agents - show full onboarding component
                <OnboardingStepsCard 
                  agent={currentAgent} 
                  onStartAgent={undefined}
                  emailVerified={user.emailVerified}
                  compact={false}
                  agentStatus={currentAgentStatus}
                />
              ) : (
                // Has agent but not deployed - show compact version with build button
                <div className="flex items-center gap-4 w-full">
                  <div className="flex-1">
                    <OnboardingStepsCard 
                      agent={currentAgent} 
                      onStartAgent={() => handleStartAgent(currentAgent.id)}
                      emailVerified={user.emailVerified}
                      compact={true}
                      agentStatus={currentAgentStatus}
                    />
                  </div>
                  <div className="shrink-0">
                    {children && children}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Header Section - Active Agents and Build Button + Stats */}
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-0">
                <ActiveAgentsCard runningAgentsCount={runningAgentsCount} />

                <div className="flex flex-col gap-3">
                  {children && children}

                  {/* Stats Section - Desktop */}
                  <div className="hidden items-center gap-6 md:flex">
                    <StatDisplay icon={UsersIcon} label="Twins" value={totalAgents} />

                    <StatDisplay icon={CheckCircleIcon} label="Approved" value={approvedActions} />

                    <StatDisplay icon={ZapIcon} label="Actions" value={totalActions} />
                  </div>
                </div>
              </div>

              {/* Stats Section - Mobile */}
              <div className="flex items-center justify-around gap-2 border-b pb-2 md:hidden">
                <StatDisplay icon={UsersIcon} label="Twins" value={totalAgents} />

                <StatDisplay icon={CheckCircleIcon} label="Approved" value={approvedActions} />

                <StatDisplay icon={ZapIcon} label="Actions" value={totalActions} />
              </div>
            </>
          )}

          {/* Grid Layout Section */}
          {currentAgent && isInitialLoading ? (
            // Show skeleton grid while agent status is loading
            <div className="grid auto-rows-[260px] grid-cols-1 gap-3 md:grid-cols-2 md:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              <AgentProfileCardSkeleton />
              <DailyReportCardSkeleton />
              <TimeTrackerCardSkeleton />
              <div className="md:row-span-2">
                <EvolutionCardSkeleton />
              </div>
              <RecentActionsCardSkeleton />
              <div className="md:col-span-2 xl:col-span-2">
                <CalendarViewCardSkeleton />
              </div>
            </div>
          ) : currentAgent && agentStatus ? (
            <div className="grid auto-rows-[260px] grid-cols-1 gap-3 md:grid-cols-2 md:gap-3 lg:grid-cols-3 xl:grid-cols-4">
              {/* Row 1 */}
              <AgentProfileCard
                agent={currentAgent}
                status={currentAgentStatus}
                onPrevious={handlePreviousAgent}
                onNext={handleNextAgent}
                hasPrevious={currentAgentIndex > 0}
                hasNext={currentAgentIndex < totalAgents - 1}
              />

              <DailyReportCardClient
                agentId={currentAgent.id}
                agentName={currentAgent.name}
                isDraft={currentAgent.isDraft}
              />

              <TimeTrackerCard
                workTime={workTime}
                isRunning={currentAgentStatus === "running"}
                onStart={handleTimeTrackerStart}
                onStop={handleTimeTrackerStop}
                loading={currentAgentStatus === "starting"}
                agent={currentAgent}
                hoursWorked={hoursWorked}
                isDraft={currentAgent.isDraft}
              />

              <div className="md:row-span-2">
                <EvolutionCardWrapper 
                  agent={currentAgent} 
                  evolutionData={agentEvolutionData[currentAgent.id] || []}
                />
              </div>

              {/* Row 2 */}
              <RecentActionsCard
                actions={currentAgentActions.slice(0, 5)}
                agentId={currentAgent.id}
                agentStatus={currentAgentStatus}
                isDraft={currentAgent.isDraft}
              />

              <div className="md:col-span-2 xl:col-span-2">
                <CalendarViewCard
                  events={calendarEvents.filter((event) => event.agentId === currentAgent.id)}
                />
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground">
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
