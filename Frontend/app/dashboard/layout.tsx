import { Toaster as ToasterUI } from "@/components/ui/toaster"
import { Toaster as ToasterSonner } from "@/components/ui/sonner"
import AgentStatusInitServer from "@/context/agent-status/agent-status-init-server"
import DarkModeSetter from "@/features/DarkModeSetter"
import React from "react"

export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AgentStatusInitServer>
        {children}
        <DarkModeSetter />
        <ToasterUI />
        <ToasterSonner
          toastOptions={{
            duration: 100000,
            closeButton: true,

            style: {
              padding: "16px",
            } as React.CSSProperties,
          }}
          richColors
        />
      </AgentStatusInitServer>
    </>
  )
}
