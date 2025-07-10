import { AgentStatusProvider } from "@/context/agent-status/agent-status-provider"
import React from "react"
import TempTest from "./TempTest"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusProvider>
        <TempTest />
        <div className="max-md:pb-8">{children}</div>
      </AgentStatusProvider>
    </>
  )
}
