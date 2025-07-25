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
