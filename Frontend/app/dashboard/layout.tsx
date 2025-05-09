import { Toaster as ToasterUI } from "@/components/ui/toaster"
import { Toaster as ToasterSonner } from "@/components/ui/sonner"
import AgentStatusInitServer from "@/context/agent-status/agent-status-init-server"
import DarkModeSetter from "@/features/DarkModeSetter"
import React from "react"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusInitServer>
        <div className="max-md:pb-8">{children}</div>
        <DarkModeSetter />
        <ToasterUI />
        <div className="hidden md:block">
          <ToasterSonner
            position="bottom-right"
            toastOptions={{
              duration: 5000, // Open for 5 seconds by default
            }}
          />
        </div>
        <div className="md:hidden">
          <ToasterSonner
            position="top-right"
            toastOptions={{
              duration: 5000, // Open for 5 seconds by default
            }}
          />
        </div>
      </AgentStatusInitServer>
    </>
  )
}
