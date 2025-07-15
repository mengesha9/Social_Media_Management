"use client"
import React, { useEffect, useRef } from "react"
import { useAgentAnalytics } from "../analytics-provider"
import * as Tabs from "@radix-ui/react-tabs"
import { AlertTriangleIcon, BrainIcon, ListIcon, LogsIcon, SettingsIcon } from "lucide-react"
import AgentSettings from "./settings/agent-settings"
import AgentTimeline from "./timeline/agent-timeline"
import AnalyticsErrors from "./errors/analytics-errors"
// import AgentBrigs from "./brigs/brigs"
import AgentTraining from "./training/agent-training"

export default function AnalyticsTabSelector() {
  const { activeTab, setActiveTab, errorData, agentData } = useAgentAnalytics()
  const tabContainerRef = useRef<HTMLDivElement>(null)
  const tabIndicatorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (tabContainerRef.current && tabIndicatorRef.current) {
      const activeTabElement = tabContainerRef.current.querySelector(
        `[data-state="active"]`,
      ) as HTMLDivElement

      if (!activeTabElement) return

      tabIndicatorRef.current.style.opacity = "1"
      tabIndicatorRef.current.style.width = `${activeTabElement.offsetWidth}px`
      tabIndicatorRef.current.style.height = `${activeTabElement.offsetHeight}px`
      tabIndicatorRef.current.style.left = `${activeTabElement.offsetLeft}px`
      tabIndicatorRef.current.style.top = `${activeTabElement.offsetTop}px`
    }
  }, [activeTab])

  return (
    <Tabs.Root
      value={activeTab}
      className="bg-background-elevated rounded-lg border"
      onValueChange={(value) => setActiveTab(value as "actions" | "settings")}
    >
      <Tabs.List
        ref={tabContainerRef}
        className="relative flex items-center gap-2 border-b px-2 py-2"
      >
        <div
          ref={tabIndicatorRef}
          style={{
            transition:
              "width 0.2s ease-in-out, height 0.2s ease-in-out, left 0.2s ease-in-out, top 0.2s ease-in-out, opacity 0.1s 0.2s ease-in-out",
          }}
          className="bg-muted absolute h-full rounded-md opacity-0 transition-all duration-200"
        />
        <Tabs.Trigger value="actions" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <ListIcon className="size-5" />
            Actions
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="settings" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <SettingsIcon className="size-5" />
            Settings
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="training" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <BrainIcon className="size-5" />
            Training
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="errors" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <LogsIcon className="size-5" />
            Logs
            {errorData && errorData.errorCount && errorData.errorCount > 0 ? (
              <span className="bg-destructive-background text-destructive-foreground border-destructive-border ml-1 flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium">
                <AlertTriangleIcon className="size-2.5" />
                {errorData.errorCount}
              </span>
            ) : null}
          </span>
        </Tabs.Trigger>
        {/* <Tabs.Trigger value="brigs" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <SparklesIcon className="size-5" />
            Brigs
          </span>
        </Tabs.Trigger> */}
      </Tabs.List>
      <Tabs.Content value="actions">
        <AgentTimeline />
      </Tabs.Content>
      <Tabs.Content value="training">
        <AgentTraining />
      </Tabs.Content>
      <Tabs.Content value="settings" className="p-4">
        <AgentSettings />
      </Tabs.Content>
      <Tabs.Content value="errors">
        <AnalyticsErrors />
      </Tabs.Content>
      {/* <Tabs.Content value="brigs">
        <AgentBrigs agentId={agentData?.id} />
      </Tabs.Content> */}
    </Tabs.Root>
  )
}
