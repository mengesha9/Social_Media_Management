"use client"

import React, { useState } from "react"
import AgentTimelineFeed from "./feed/agent-timeline-feed"
import { TwitterAgentBehaviorFormCompact } from "../settings/twitter-behavior-form-compact"
import { LinkedInAgentBehaviorFormCompact } from "../settings/linkedin-behavior-form-compact"
import { RedditAgentBehaviorFormCompact } from "../settings/reddit-behavior-form-compact"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { ChevronDownIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function AgentTimeline() {
  const { agentData } = useAgentAnalytics()
  const [isOpen, setIsOpen] = useState(false)
  
  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 p-2 sm:p-4">
      {/* Mobile: Agent Behavior at top - Collapsible */}
      {(agentData.client === "twitter" || agentData.client === "linkedin" || agentData.client === "reddit") && (
        <div className="block lg:hidden">
          <div className="rounded-lg border bg-background-elevated overflow-hidden">
            <Button 
              variant="ghost" 
              className="w-full p-3 sm:p-4 rounded-none justify-between hover:bg-transparent active:scale-[0.99]"
              onClick={() => setIsOpen(!isOpen)}
            >
              <h3 className="text-sm font-semibold">Agent Behavior</h3>
              <ChevronDownIcon 
                className={`h-4 w-4 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`} 
              />
            </Button>
            <div className={`border-t transition-all duration-200 ${
              isOpen ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0 overflow-hidden"
            }`}>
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
      {(agentData.client === "twitter" || agentData.client === "linkedin" || agentData.client === "reddit") && (
        <div className="sticky top-20 h-fit w-80 flex-shrink-0 hidden lg:block xl:w-100 2xl:w-125">
          <div className="rounded-lg border bg-background-elevated">
            <div className="p-4 border-b">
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
              <span className="font-medium">Tip:</span> Use <kbd className="bg-muted px-1 py-0.5 rounded text-[11px]">Tab</kbd> to navigate actions, 
              <kbd className="bg-muted px-1 py-0.5 rounded text-[11px]">A</kbd> to approve, 
              <kbd className="bg-muted px-1 py-0.5 rounded text-[11px]">R</kbd> to reject
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
