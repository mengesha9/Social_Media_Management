import { Toaster } from "@/components/ui/toaster"
import AgentStatusInitServer from "@/context/agent-status/agent-status-init-server"
import DarkModeSetter from "@/features/DarkModeSetter"
import React from "react"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusInitServer>
        <DarkModeSetter />
        {/* <Toaster /> */}
        {children}
      </AgentStatusInitServer>
    </>
  )
}
