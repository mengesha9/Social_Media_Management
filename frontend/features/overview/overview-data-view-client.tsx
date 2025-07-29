"use client"

import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useTimeTracking } from "@/context/time-tracking/time-tracking-provider"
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

// Agent navigation state interface for better type safety
interface AgentNavigationState {
  currentIndex: number
  currentAgentId: string | null
}

export const OverviewDataViewClient = ({
  user,
  recentActions,
  calendarEvents = [],
  agentEvolutionData = {},
  children,
}: OverviewDataViewInnerProps) => {
  const { agentStatus, handleStartAgent, handleStopAgent } = useAgentStatus()
  const { saveSessionTime } = useTimeTracking()
  
  // FIXED: Combined state to prevent race conditions
  const [agentNavigation, setAgentNavigation] = useState<AgentNavigationState>({
    currentIndex: 0,
    currentAgentId: null
  })
  
  // Check if we're in the initial loading state
  const isInitialLoading = agentStatus === null
  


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

  // FIXED: Initialize currentAgentId on first load with atomic state update
  useEffect(() => {
    if (allAgents.length > 0 && agentNavigation.currentAgentId === null) {
      setAgentNavigation({
        currentIndex: 0,
        currentAgentId: allAgents[0].id
      })
    }
  }, [allAgents, agentNavigation.currentAgentId])

  // FIXED: Sync currentAgentIndex with currentAgentId when array changes (atomic updates)
  useEffect(() => {
    if (agentNavigation.currentAgentId && allAgents.length > 0) {
      const newIndex = allAgents.findIndex(agent => agent.id === agentNavigation.currentAgentId)
      if (newIndex !== -1 && newIndex !== agentNavigation.currentIndex) {
        console.log(`[AgentNavigation] Agent ${agentNavigation.currentAgentId} moved from index ${agentNavigation.currentIndex} to ${newIndex}`)
        setAgentNavigation(prev => ({
          ...prev,
          currentIndex: newIndex
        }))
      }
    }
  }, [allAgents, agentNavigation.currentAgentId, agentNavigation.currentIndex])

  const totalAgents = allAgents.length
  const approvedActions = recentActions.thisPeriod.filter(
    (action) => action.status === "approved",
  ).length
  const totalActions = recentActions.thisPeriod.length
  const runningAgentsCount = agentStatus?.filter((agent) => agent.status === "running").length || 0

  // Get current agent from all agents (including drafts)
  const currentAgent = allAgents[agentNavigation.currentIndex]
  const currentAgentStatus = currentAgent?.isDraft
    ? ("draft" as const)
    : agentStatus?.find((a) => a.id === currentAgent?.id)?.status || "stopped"

  // Get actions for current agent only, sorted by most recent
  const currentAgentActions = currentAgent
    ? recentActions.thisPeriod
        .filter((action) => action.agentId === currentAgent.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : []

  // FIXED: Atomic state updates to prevent race conditions
  const handlePreviousAgent = useCallback(() => {
    const newIndex = Math.max(0, agentNavigation.currentIndex - 1)
    const newAgent = allAgents[newIndex]
    
    if (newAgent) {
      console.log(`[AgentNavigation] Previous: switching to agent ${newAgent.id} at index ${newIndex}`)
      setAgentNavigation({
        currentIndex: newIndex,
        currentAgentId: newAgent.id
      })
    }
  }, [agentNavigation.currentIndex, allAgents])

  const handleNextAgent = useCallback(() => {
    const newIndex = Math.min(allAgents.length - 1, agentNavigation.currentIndex + 1)
    const newAgent = allAgents[newIndex]
    
    if (newAgent) {
      console.log(`[AgentNavigation] Next: switching to agent ${newAgent.id} at index ${newIndex}`)
      setAgentNavigation({
        currentIndex: newIndex,
        currentAgentId: newAgent.id
      })
    }
  }, [agentNavigation.currentIndex, allAgents])

  const handleTimeTrackerStart = useCallback(async () => {
    if (currentAgent && !currentAgent.isDraft) {
      console.log(`[TimeTracking] Starting agent ${currentAgent.id} (currentAgentId: ${agentNavigation.currentAgentId})`)
      
      // The AgentStatusProvider will handle the actual API call and state management
      try {
        await handleStartAgent(currentAgent.id)
        console.log(`[AgentNavigation] After start: currentAgent=${currentAgent.id}, currentAgentId=${agentNavigation.currentAgentId}, index=${agentNavigation.currentIndex}`)
      } catch (error) {
        console.error('[TimeTracking] Error starting agent:', error)
      }
    }
  }, [currentAgent, handleStartAgent, agentNavigation.currentAgentId, agentNavigation.currentIndex])

  const handleTimeTrackerStop = useCallback(async () => {
    if (currentAgent && !currentAgent.isDraft) {
      console.log(`[TimeTracking] Stopping agent ${currentAgent.id} (currentAgentId: ${agentNavigation.currentAgentId})`)
      
      // Calculate session time if running
      const agent = agentStatus?.find((a) => a.id === currentAgent.id)
      if (agent && agent.lastActivity) {
        const startTime = new Date(agent.lastActivity)
        const now = new Date()
        const sessionSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000)
        
        console.log('[TimeTracking] Session duration:', sessionSeconds, 'seconds')
        
        // Save session time through context
        if (sessionSeconds > 0) {
          saveSessionTime(currentAgent.id, sessionSeconds)
        }
      }
      
      // Stop the agent
      try {
        await handleStopAgent(currentAgent.id)
        console.log(`[AgentNavigation] After stop: currentAgent=${currentAgent.id}, currentAgentId=${agentNavigation.currentAgentId}, index=${agentNavigation.currentIndex}`)
      } catch (error) {
        console.error('[TimeTracking] Error stopping agent:', error)
      }
    }
  }, [currentAgent, handleStopAgent, agentStatus, saveSessionTime, agentNavigation.currentAgentId, agentNavigation.currentIndex])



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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 w-full">
                  {/* Onboarding Steps - 2x2 grid on mobile, flex on desktop */}
                  <div className="order-2 sm:order-1 sm:flex-1">
                    <OnboardingStepsCard 
                      agent={currentAgent} 
                      onStartAgent={() => handleStartAgent(currentAgent.id)}
                      emailVerified={user.emailVerified}
                      compact={true}
                      agentStatus={currentAgentStatus}
                    />
                  </div>
                  {/* Agent Limit Button - Full width on mobile, right side on desktop */}
                  <div className="order-1 sm:order-2 w-full sm:w-auto sm:shrink-0">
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
                    <StatDisplay icon={UsersIcon} label={totalAgents === 1 ? "Agent" : "Agents"} value={totalAgents} />

                    <StatDisplay icon={CheckCircleIcon} label="Approved" value={approvedActions} />

                    <StatDisplay icon={ZapIcon} label="Actions" value={totalActions} />
                  </div>
                </div>
              </div>

              {/* Stats Section - Mobile */}
              <div className="flex items-center justify-around gap-2 border-b pb-2 md:hidden">
                <StatDisplay icon={UsersIcon} label={totalAgents === 1 ? "Agent" : "Agents"} value={totalAgents} />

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
                hasPrevious={agentNavigation.currentIndex > 0}
                hasNext={agentNavigation.currentIndex < totalAgents - 1}
              />

              <DailyReportCardClient
                agentId={currentAgent.id}
                agentName={currentAgent.name}
                isDraft={currentAgent.isDraft}
              />

              <TimeTrackerCard
                isRunning={currentAgentStatus === "running"}
                onStart={handleTimeTrackerStart}
                onStop={handleTimeTrackerStop}
                loading={currentAgentStatus === "starting"}
                agent={currentAgent}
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
                actions={currentAgentActions}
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
