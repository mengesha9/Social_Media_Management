import BuildAgentDropdown from "@/features/navigation/right-side-menu/build-agent-dropdown"
import { getAgentActions } from "@/fetches/agent/getAgentActions"
import {
  getScheduledActions,
  transformActionToCalendarEvent,
} from "@/fetches/agent/getScheduledActions"
import { UserInfo } from "@/types/user"
import { addWeeks, endOfWeek, startOfWeek } from "date-fns"
import { OverviewDataViewClient } from "./overview-data-view-client"

interface OverviewDataViewProps {
  user: UserInfo<{ withAgents: true; withCredentials: true; withOrganization: true }>
}

export default async function OverviewDataView({ user }: OverviewDataViewProps) {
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
  const calendarEvents =
    scheduledActions
      ?.map(transformActionToCalendarEvent)
      .filter((event): event is NonNullable<typeof event> => event !== null) || []

  return (
    <OverviewDataViewClient
      user={user}
      recentActions={recentActions}
      userWithAgents={user}
      calendarEvents={calendarEvents}
    >
      <BuildAgentDropdown />
    </OverviewDataViewClient>
  )
}
