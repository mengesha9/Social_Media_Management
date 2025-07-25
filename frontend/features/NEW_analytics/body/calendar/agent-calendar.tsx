"use client"

import React from "react"
import CalendarRecentActions from "./calendar-recent-actions"
import CalendarMainView from "./calendar-main-view"

export default function AgentCalendar() {
  return (
    <div className="flex flex-col lg:flex-row gap-4 p-4 h-[calc(100vh-12rem)] overflow-hidden">
      <div className="lg:w-1/3 lg:min-w-[320px] lg:max-w-[400px] h-full overflow-hidden">
        <CalendarRecentActions />
      </div>
      <div className="flex-1 h-full overflow-hidden">
        <CalendarMainView />
      </div>
    </div>
  )
}