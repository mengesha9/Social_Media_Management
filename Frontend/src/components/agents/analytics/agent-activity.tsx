"use client"

import SectionLayout from "@/components/layout/section-layout"
import AgentActivityFilters from "./filters/agent-activity-filters"
import * as Tabs from "@radix-ui/react-tabs"
import AgentTimeline from "./agent-timeline"
import AgentControls from "./agent-controls/agent-controls"
import styles from "./agent-activity.module.css"
import { useEffect, useRef, useState } from "react"

export default function AgentActivity() {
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
    tabRef.current.style.width = `${selectedTab.clientWidth - 32}px`
    tabRef.current.style.left = `${selectedTab.offsetLeft + 16}px`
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
      <SectionLayout flexDirection="column" className="w-full">
        <Tabs.List className="flex items-center relative" ref={containerRef}>
          <div
            ref={tabRef}
            className="h-1 bg-purple-500 rounded-full absolute -bottom-1 transition-all duration-150"
          />
          <Tabs.Trigger
            data-tab-label="activity"
            value="activity"
            className={`px-4 font-semibold text-2xl hover:text-foreground transition-colors duration-150 ${styles.tabTrigger}`}
          >
            Activity
          </Tabs.Trigger>
          <Tabs.Trigger
            data-tab-label="settings"
            value="settings"
            className={`px-4 font-medium text-2xl hover:text-foreground transition-colors duration-150 ${styles.tabTrigger}`}
          >
            Settings
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="activity" className={styles.tabContent}>
          <div className="flex gap-12 p-8 border rounded-xl relative">
            <div className="flex-grow">
              <AgentTimeline />
            </div>
            <div className="flex flex-col gap-4 flex-shrink-0 h-fit sticky top-8 w-[450px]">
              <AgentActivityFilters />
            </div>
          </div>
        </Tabs.Content>
        <Tabs.Content value="settings" className={styles.tabContent}>
          <div className="flex gap-12 p-8 border rounded-xl relative">
            <AgentControls />
          </div>
        </Tabs.Content>
      </SectionLayout>
    </Tabs.Root>
  )
}
