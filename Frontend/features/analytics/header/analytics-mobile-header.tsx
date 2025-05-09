"use client"
import { Button } from "@/components/ui/button"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/context/analytics-provider"
import StartStopDialog from "@/features/agent/start-stop-dialog"
import { FunnelIcon } from "@heroicons/react/24/outline"
import React, { useEffect, useRef, useState } from "react"

export default function AnalyticsMobileHeader() {
  const { agentData, user } = useAgentAnalytics()
  const { agentStatus, isLoading } = useAgentStatus()
  const [isStuck, setIsStuck] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)

  // an effect that triggers on scroll
  useEffect(() => {
    const handleScroll = () => {
      if (navRef.current) {
        if (navRef.current.getBoundingClientRect().top <= 0) {
          setIsStuck(true)
        } else {
          setIsStuck(false)
        }
      }
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const statusLoading = isLoading === "all" || isLoading.includes(agentData.id)
  const isRunning = !!agentStatus.find((status) => status === agentData.id)

  return (
    <div
      ref={navRef}
      style={{
        transition:
          "padding .15s ease-in-out, margin .15s ease-in-out, width .15s ease-in-out, border-radius .15s ease-in-out, box-shadow .15s ease-in-out",
      }}
      id="analytics-mobile-header"
      className={`${isStuck ? "-mx-2 w-[calc(100%+1rem)] rounded-t-none px-4 shadow-lg" : "mx-0 w-full rounded-t-lg px-2 shadow-none"} bg-background sticky top-0 left-0 z-10 overflow-hidden border-b py-2`}
    >
      <nav className="flex justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`${isStuck ? "translate-y-0 opacity-100 delay-25" : "pointer-events-none translate-y-4 opacity-0"} transition-all duration-150`}
          >
            <StartStopDialog user={user} agent={agentData} size="icon" />
          </div>
          <h2
            className={`${isStuck ? "translate-y-0 opacity-100 delay-50" : "pointer-events-none translate-y-4 opacity-0"} font-medium transition-all duration-150`}
          >
            {agentData.name}
          </h2>
          <div
            className={`${isStuck ? "translate-y-0 opacity-100 delay-75" : "pointer-events-none translate-y-4 opacity-0"} transition-all duration-150`}
          >
            {statusLoading ? (
              <div className="bg-muted-less flex h-2.5 w-2.5 items-center justify-center rounded-full">
                <div className="bg-muted-less h-2.5 w-2.5 animate-ping rounded-full" />
              </div>
            ) : isRunning ? (
              <div className="bg-success-border flex h-2.5 w-2.5 items-center justify-center rounded-full">
                <div className="bg-success-border h-2.5 w-2.5 animate-ping rounded-full" />
              </div>
            ) : (
              <div className="bg-destructive-background border-destructive-border flex h-2.5 w-2.5 items-center justify-center rounded-full border" />
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline">
            <FunnelIcon className="h-4 w-4" />
            Filter
          </Button>
        </div>
      </nav>
    </div>
  )
}
