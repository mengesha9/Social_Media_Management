import { AgentStatusProvider } from "@/context/agent-status/agent-status-provider"
import DarkModeSetter from "@/features/DarkModeSetter"
import React from "react"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusProvider>
        <div className="max-md:pb-8">{children}</div>
        <DarkModeSetter />
      </AgentStatusProvider>
    </>
  )
}
