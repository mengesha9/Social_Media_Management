import { AgentStatusProvider } from "@/context/agent-status/agent-status-provider"
import { TimeTrackingProvider } from "@/context/time-tracking/time-tracking-provider"
import React from "react"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusProvider>
        <TimeTrackingProvider>
          <div className="max-md:pb-8">{children}</div>
        </TimeTrackingProvider>
      </AgentStatusProvider>
    </>
  )
}
