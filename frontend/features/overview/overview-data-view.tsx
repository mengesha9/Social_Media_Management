import { getAgentActions } from "@/fetches/agent/getAgentActions"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getScheduledActions, transformActionToCalendarEvent } from "@/fetches/agent/getScheduledActions"
import { getCharacterEvolution, CharacterEvolution } from "@/fetches/agent/getCharacterEvolution"
import { UserInfo } from "@/types/user"
import React from "react"
import { OverviewDataViewClient } from "./overview-data-view-client"
import { Skeleton } from "@/components/ui/skeleton"
import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import { startOfWeek, endOfWeek, addWeeks } from "date-fns"

interface OverviewDataViewProps {
  user: UserInfo<{ withAgents: true; withCredentials: true }>
}

export default async function OverviewDataView({
  user,
}: OverviewDataViewProps) {
  const { data, error } = await getAgentActions({
    userId: user.id,
    from: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    to: new Date(),
    includeLastPeriod: true,
  })
  const recentActions = error || !data ? { thisPeriod: [], lastPeriod: [] } : data
  
  // Fetch scheduled actions for the next 4 weeks
  const now = new Date()
  const weekStart = startOfWeek(now)
  const weekEnd = endOfWeek(addWeeks(now, 4))
  
  const { data: scheduledActions } = await getScheduledActions(user.id, weekStart, weekEnd)
  
  // Transform scheduled actions to calendar events
  const calendarEvents = scheduledActions
    ?.map(transformActionToCalendarEvent)
    .filter((event): event is NonNullable<typeof event> => event !== null) || []

  // Fetch character evolution data for all agents
  const agentEvolutionData: Record<string, CharacterEvolution[]> = {}
  
  if (user.agents && user.agents.length > 0) {
    await Promise.all(
      user.agents.map(async (agent) => {
        const { data: evolution } = await getCharacterEvolution(agent.id)
        agentEvolutionData[agent.id] = evolution || []
      })
    )
  }
  
  return (
    <OverviewDataViewClient 
      user={user} 
      recentActions={recentActions} 
      userWithAgents={user}
      calendarEvents={calendarEvents}
      agentEvolutionData={agentEvolutionData}
    >
      <BuildAgentDropdown />
    </OverviewDataViewClient>
  )
}

export function OverviewDataViewSkeleton() {
  return (
    <div className="space-y-4">
      <div className="bg-card flex flex-col rounded-lg border">
        <div className="flex flex-col gap-2 p-3 md:gap-4 md:p-4">
          <div className="flex items-center justify-between mb-2">
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-9 w-32" />
          </div>
          
          <div className="flex items-center justify-between gap-4">
            {/* Left side - Active Agents skeleton */}
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-16 rounded-md" />
            </div>

            {/* Right side - 3 stat cards skeleton */}
            <div className="flex items-center gap-10">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-start gap-2">
                  <Skeleton className="h-5 w-5 mt-0.5" />
                  <div className="flex flex-col">
                    <Skeleton className="h-7 w-12 mb-1" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
