"use client"
import React, { useEffect, useRef, useState } from "react"
import * as Tabs from "@radix-ui/react-tabs"
import styles from "@/styles/agent-activity.module.css"
import AgentActivityFilters from "./timeline/agent-activity-filters"
import AgentTimeline from "./timeline/agent-timeline"

export default function AnalyticsBody() {
  const [activeTab, setActiveTab] = useState("activity")
  const tabRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleTabChange = (value: string) => {
    if (!containerRef.current || !tabRef.current) return
    setActiveTab(value)
    const selectedTab = containerRef.current.querySelector(
      `[data-tab-label="${value}"]`
    ) as HTMLButtonElement
    if (!selectedTab) return
    tabRef.current.style.width = `${selectedTab.clientWidth}px`
    tabRef.current.style.left = `${selectedTab.offsetLeft}px`
  }

  useEffect(() => {
    handleTabChange("activity")
  }, [])
  return (
    <Tabs.Root
      className="flex items-center"
      value={activeTab}
      onValueChange={handleTabChange}
    >
      <div className="flex w-full flex-col gap-6">
        <Tabs.List
          className="bg-accent-background relative flex w-fit items-center rounded-lg border p-1"
          ref={containerRef}
        >
          <div
            ref={tabRef}
            className="bg-secondary absolute top-1 z-0 h-[calc(100%_-_8px)] rounded-md border transition-all duration-[250ms]"
          />
          <Tabs.Trigger
            data-tab-label="activity"
            value="activity"
            className={`hover:text-foreground z-10 px-4 py-1 text-2xl font-medium transition-colors duration-150 ${styles.tabTrigger}`}
          >
            Activity
          </Tabs.Trigger>
          <Tabs.Trigger
            data-tab-label="settings"
            value="settings"
            className={`hover:text-foreground z-10 px-4 py-1 text-2xl font-medium transition-colors duration-150 ${styles.tabTrigger}`}
          >
            Settings
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="activity" className={styles.tabContent}>
          <div className="relative flex gap-12 rounded-xl border p-8">
            <div className="flex-grow">
              <AgentTimeline />
            </div>
            <div className="sticky top-8 flex h-fit w-[450px] flex-shrink-0 flex-col gap-4">
              <AgentActivityFilters />
            </div>
          </div>
        </Tabs.Content>
        <Tabs.Content value="settings" className={styles.tabContent}>
          <div className="relative flex gap-12 rounded-xl border p-8">
            {/* <AgentControls /> */}
          </div>
        </Tabs.Content>
      </div>
    </Tabs.Root>
  )
}
