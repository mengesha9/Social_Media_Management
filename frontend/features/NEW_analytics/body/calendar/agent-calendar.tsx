"use client"

import React from "react"
import CalendarRecentActions from "./calendar-recent-actions"
import CalendarMainView from "./calendar-main-view"

export default function AgentCalendar() {
  return (
    <div className="flex flex-col lg:flex-row gap-4 p-4 min-h-[600px] lg:h-[calc(100vh-12rem)]">
      <div className="lg:w-1/3 lg:min-w-[320px] lg:max-w-[400px] w-full lg:h-full">
        <CalendarRecentActions />
      </div>
      <div className="flex-1 w-full lg:h-full min-h-[500px]">
        <CalendarMainView />
      </div>
    </div>
  )
}