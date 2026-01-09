"use client"

import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"
import { LinkedInAgentBehaviorFormCompact } from "../settings/linkedin-behavior-form-compact"
import { RedditAgentBehaviorFormCompact } from "../settings/reddit-behavior-form-compact"
import { TwitterAgentBehaviorFormCompact } from "../settings/twitter-behavior-form-compact"
import AgentTimelineFeed from "./feed/agent-timeline-feed"

export default function AgentTimeline() {
  const { agentData } = useAgentAnalytics()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex flex-col gap-3 p-2 sm:p-4 lg:flex-row lg:gap-4">
      {/* Mobile: Agent Behavior at top - Collapsible */}
      {(agentData.client === "twitter" ||
        agentData.client === "linkedin" ||
        agentData.client === "reddit") && (
        <div className="block lg:hidden">
          <div className="bg-background-elevated overflow-hidden rounded-lg border">
            <Button
              variant="ghost"
              className="w-full justify-between rounded-none p-3 hover:bg-transparent active:scale-[0.99] sm:p-4"
              onClick={() => setIsOpen(!isOpen)}
            >
              <h3 className="text-sm font-semibold">Agent Behavior</h3>
              <ChevronDownIcon
                className={`h-4 w-4 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </Button>
            <div
              className={`border-t transition-all duration-200 ${
                isOpen
                  ? "max-h-[1000px] overflow-y-auto opacity-100"
                  : "max-h-0 overflow-hidden opacity-0"
              }`}
            >
              <div className="p-3 sm:p-4">
                {agentData.client === "twitter" ? (
                  <TwitterAgentBehaviorFormCompact />
                ) : agentData.client === "linkedin" ? (
                  <LinkedInAgentBehaviorFormCompact />
                ) : (
                  <RedditAgentBehaviorFormCompact />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Timeline Feed - Full width on mobile */}
      <div className="flex-1">
        <AgentTimelineFeed />
      </div>

      {/* Desktop: Sidebar with Behavior Form */}
      {(agentData.client === "twitter" ||
        agentData.client === "linkedin" ||
        agentData.client === "reddit") && (
        <div className="sticky top-20 hidden max-h-[calc(100vh-5rem)] w-80 shrink-0 flex-col overflow-y-auto lg:flex xl:w-100 2xl:w-125">
          <div className="bg-background-elevated rounded-lg border">
            <div className="border-b p-4">
              <h3 className="text-base font-semibold">Agent Behavior</h3>
            </div>
            <div className="p-4">
              {agentData.client === "twitter" ? (
                <TwitterAgentBehaviorFormCompact />
              ) : agentData.client === "linkedin" ? (
                <LinkedInAgentBehaviorFormCompact />
              ) : (
                <RedditAgentBehaviorFormCompact />
              )}
            </div>
          </div>
          {/* Keyboard shortcuts tip */}
          <div className="mt-3 px-1">
            <p className="text-muted-foreground text-xs">
              <span className="font-medium">Tip:</span> Use{" "}
              <kbd className="bg-muted rounded px-1 py-0.5 text-[11px]">Tab</kbd> to navigate
              actions,
              <kbd className="bg-muted rounded px-1 py-0.5 text-[11px]">A</kbd> to approve,
              <kbd className="bg-muted rounded px-1 py-0.5 text-[11px]">R</kbd> to reject
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
