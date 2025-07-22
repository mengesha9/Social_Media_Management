"use client"

import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { ActionInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { CheckCircleIcon, ZapIcon, UsersIcon } from "lucide-react"
import { StatDisplay } from "@/components/ui/stat-display"
import { AgentProfileCard } from "./components/agent-profile-card"
import { DailyReportCard } from "./components/daily-report-card"
import { TimeTrackerCard } from "./components/time-tracker-card"
import { EvolutionCard } from "./components/evolution-card"
import { RecentActionsCard } from "./components/recent-actions-card"
import { CalendarViewCard } from "./components/calendar-view-card"
import { ActiveAgentsCard } from "./components/active-agents-card"
import { useState, useCallback, useMemo } from "react"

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
  children?: React.ReactNode
}

export const OverviewDataViewClient = ({ user, recentActions, calendarEvents = [], children }: OverviewDataViewInnerProps) => {
  const { agentStatus, handleStartAgent, handleStopAgent } = useAgentStatus()
  const [currentAgentIndex, setCurrentAgentIndex] = useState(0)

  // Sort agents by status hierarchy: running → stopped → draft
  const sortedAgents = useMemo(() => {
    if (!user.agents) return []
    
    return [...user.agents].sort((a, b) => {
      // Get status for each agent
      const statusA = a.isDraft ? "draft" : agentStatus?.find(s => s.id === a.id)?.status || "stopped"
      const statusB = b.isDraft ? "draft" : agentStatus?.find(s => s.id === b.id)?.status || "stopped"
      
      // Define priority (lower number = higher priority)
      const getPriority = (status: string) => {
        switch (status) {
          case "running": return 0
          case "starting": return 1
          case "stopped": return 2
          case "draft": return 3
          default: return 4
        }
      }
      
      return getPriority(statusA) - getPriority(statusB)
    })
  }, [user.agents, agentStatus])

  const allAgents = sortedAgents
  
  const totalAgents = allAgents.length
  const approvedActions = recentActions.thisPeriod.filter(action => action.status === "approved").length
  const totalActions = recentActions.thisPeriod.length
  const runningAgentsCount = agentStatus?.filter(agent => agent.status === "running").length || 0
  
  // Get current agent from all agents (including drafts)
  const currentAgent = allAgents[currentAgentIndex]
  const currentAgentStatus = currentAgent?.isDraft 
    ? "draft" as const
    : agentStatus?.find(a => a.id === currentAgent?.id)?.status || "stopped"

  // Get actions for current agent only, sorted by most recent
  const currentAgentActions = currentAgent 
    ? recentActions.thisPeriod
        .filter(action => action.agentId === currentAgent.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : []

  const handlePreviousAgent = useCallback(() => {
    setCurrentAgentIndex(prev => Math.max(0, prev - 1))
  }, [])

  const handleNextAgent = useCallback(() => {
    setCurrentAgentIndex(prev => Math.min(allAgents.length - 1, prev + 1))
  }, [allAgents.length])

  const handleTimeTrackerStart = useCallback(() => {
    if (currentAgent && !currentAgent.isDraft) {
      handleStartAgent(currentAgent.id)
    }
  }, [currentAgent, handleStartAgent])

  const handleTimeTrackerStop = useCallback(() => {
    if (currentAgent && !currentAgent.isDraft) {
      handleStopAgent(currentAgent.id)
    }
  }, [currentAgent, handleStopAgent])

  // Calculate work time based on agent logs or activity
  const calculateWorkTime = useCallback(() => {
    if (!currentAgent || currentAgent.isDraft) return { time: "00:00:00", hours: 0 }
    
    const agent = agentStatus?.find(a => a.id === currentAgent.id)
    
    // If agent is running, calculate time since last activity
    if (agent && agent.status === "running" && agent.lastActivity) {
      const startTime = new Date(agent.lastActivity)
      const now = new Date()
      const diffMs = now.getTime() - startTime.getTime()
      
      // Convert to hours, minutes, and seconds
      const hours = Math.floor(diffMs / (1000 * 60 * 60))
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000)
      const totalHours = diffMs / (1000 * 60 * 60)
      
      // Format time as HH:MM:SS
      const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      
      return { time: timeString, hours: totalHours }
    }
    
    // For stopped agents, we'll show accumulated time for today
    // In a real system this would come from session tracking
    // For now, default to showing today's session time
    const defaultHours = 1.7  // Today's session time
    const hours = Math.floor(defaultHours)
    const minutes = Math.floor((defaultHours - hours) * 60)
    const seconds = Math.floor(((defaultHours - hours) * 60 - minutes) * 60)
    
    const timeString = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    
    return { time: timeString, hours: defaultHours }
  }, [currentAgent, agentStatus])

  const { time: workTime, hours: hoursWorked } = calculateWorkTime()

  return (
    <div className="space-y-4">
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-3 p-3 md:p-4">
          {/* Header Section - Active Agents and Build Button + Stats */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 md:gap-0">
            <ActiveAgentsCard runningAgentsCount={runningAgentsCount} />
            
            <div className="flex flex-col gap-3">
              {children && children}
              
              {/* Stats Section - Desktop */}
              <div className="hidden md:flex items-center gap-6">
                <StatDisplay 
                  icon={UsersIcon}
                  label="Twins"
                  value={totalAgents}
                />
                
                <StatDisplay 
                  icon={CheckCircleIcon}
                  label="Approved"
                  value={approvedActions}
                />
                
                <StatDisplay 
                  icon={ZapIcon}
                  label="Actions"
                  value={totalActions}
                />
              </div>
            </div>
          </div>
          
          {/* Stats Section - Mobile */}
          <div className="flex md:hidden items-center justify-around gap-2 pb-2 border-b">
            <StatDisplay 
              icon={UsersIcon}
              label="Twins"
              value={totalAgents}
            />
            
            <StatDisplay 
              icon={CheckCircleIcon}
              label="Approved"
              value={approvedActions}
            />
            
            <StatDisplay 
              icon={ZapIcon}
              label="Actions"
              value={totalActions}
            />
          </div>

          {/* Grid Layout Section */}
          {currentAgent ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-3 auto-rows-[260px]">
              {/* Row 1 */}
              <AgentProfileCard
                agent={currentAgent}
                status={currentAgentStatus}
                onPrevious={handlePreviousAgent}
                onNext={handleNextAgent}
                hasPrevious={currentAgentIndex > 0}
                hasNext={currentAgentIndex < totalAgents - 1}
              />
              
              <DailyReportCard
                hoursWorked={hoursWorked}
                agentId={currentAgent.id}
                agentName={currentAgent.name}
              />
              
              <TimeTrackerCard
                workTime={workTime}
                isRunning={currentAgentStatus === "running"}
                onStart={handleTimeTrackerStart}
                onStop={handleTimeTrackerStop}
                loading={currentAgentStatus === "starting"}
                agentId={currentAgent.id}
                hoursWorked={hoursWorked}
                isDraft={currentAgent.isDraft}
              />
              
              <div className="md:row-span-2">
                <EvolutionCard
                  agent={currentAgent}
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
                  events={calendarEvents.filter(event => event.agentId === currentAgent.id)} 
                />
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No agents found. Create your first agent to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
