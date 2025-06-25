"use client"
import styles from "@/styles/agent-activity.module.css"
import * as Tabs from "@radix-ui/react-tabs"
import { useEffect, useRef } from "react"
import AgentSettings from "./settings/agent-settings"
import AgentActivityFilters from "./timeline/agent-activity-filters"
import AgentTimeline from "./timeline/agent-timeline"
import {
  useAgentAnalytics,
  tabs,
  type Tabs as AgentTabs,
} from "@/context/analytics-provider"
import AnalyticsMobileHeader from "./header/analytics-mobile-header"

export default function AnalyticsBody() {
  const tabRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const { agentActions, activeTab, setActiveTab } = useAgentAnalytics()

  const handleTabChange = (value: AgentTabs) => {
    if (!containerRef.current || !tabRef.current) return
    setActiveTab(value)
    const selectedTab = containerRef.current.querySelector(
      `[data-tab-label="${value}"]`
    ) as HTMLButtonElement
    if (!selectedTab) return
    tabRef.current.style.width = `${selectedTab.clientWidth - 16}px`
    tabRef.current.style.left = `${selectedTab.offsetLeft + 8}px`
  }

  useEffect(() => {
    handleTabChange("All")
  }, [])

  return (
    <Tabs.Root
      className="flex flex-col gap-4"
      value={activeTab}
      onValueChange={(value) => handleTabChange(value as AgentTabs)}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold md:text-xl">Activity</h2>
      </div>
      <div className="bg-card flex w-full flex-col gap-6 rounded-lg border">
        <Tabs.List
          className="relative border-b px-4 py-2 max-md:hidden"
          ref={containerRef}
        >
          <div
            ref={tabRef}
            className="bg-primary absolute -bottom-0.25 z-0 h-0.75 rounded transition-all duration-[250ms]"
          />
          {tabs.map((tab) => (
            <Tabs.Trigger
              key={tab}
              data-tab-label={tab}
              value={tab}
              className={`hover:text-foreground text-muted-foreground data-[state=active]:text-primary z-10 cursor-pointer px-4 py-1 text-lg font-medium transition-colors duration-100`}
            >
              {tab}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <AnalyticsMobileHeader />

        <div className="relative flex gap-4 rounded-xl px-2 xl:gap-8 2xl:gap-12">
          <div className="flex-grow">
            <Tabs.Content value="All" className={styles.tabContent}>
              <AgentTimeline initialActions={agentActions.All} />
            </Tabs.Content>
            <Tabs.Content value="Posts" className={styles.tabContent}>
              <AgentTimeline initialActions={agentActions.Posts} />
            </Tabs.Content>
            <Tabs.Content value="Replies" className={styles.tabContent}>
              <AgentTimeline initialActions={agentActions.Replies} />
            </Tabs.Content>
            <Tabs.Content value="Interactions" className={styles.tabContent}>
              <AgentTimeline initialActions={agentActions.Interactions} />
            </Tabs.Content>
            <Tabs.Content value="Permissions" className={styles.tabContent}>
              <AgentSettings />
            </Tabs.Content>
          </div>
          {activeTab !== "Permissions" && (
            // <div className="sticky top-8 flex h-fit w-[max(550px,40%)] flex-shrink-0 flex-col gap-4">
            <div className="sticky top-8 flex h-fit flex-shrink-0 flex-col gap-4 max-md:hidden md:w-[220px] xl:w-[375px] 2xl:w-[550px]">
              <AgentActivityFilters view="desktop" />
            </div>
          )}
        </div>
      </div>
    </Tabs.Root>
  )
}
