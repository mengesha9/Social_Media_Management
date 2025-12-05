"use client"

import CalendarMainView from "./calendar-main-view"
import CalendarRecentActions from "./calendar-recent-actions"

export default function AgentCalendar() {
  return (
    <div className="flex min-h-[600px] flex-col gap-4 p-4 lg:h-[calc(100vh-12rem)] lg:flex-row">
      <div className="w-full lg:h-full lg:w-1/3 lg:max-w-[400px] lg:min-w-[320px]">
        <CalendarRecentActions />
      </div>
      <div className="min-h-[500px] w-full flex-1 lg:h-full">
        <CalendarMainView />
      </div>
    </div>
  )
}
