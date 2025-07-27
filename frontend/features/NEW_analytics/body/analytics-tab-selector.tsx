"use client"
import React, { useEffect, useRef, useState } from "react"
import { useAgentAnalytics } from "../analytics-provider"
import { trackAnalyticsViewed } from "@/lib/posthog-product-events"
import * as Tabs from "@radix-ui/react-tabs"
import {
  AlertTriangleIcon,
  BrainIcon,
  ChevronRightIcon,
  ListIcon,
  LogsIcon,
  SettingsIcon,
  MoreVerticalIcon,
  BookOpenIcon,
  CalendarIcon,
  ChartBarIcon,
} from "lucide-react"
import AgentSettings from "./settings/agent-settings"
import AgentTimeline from "./timeline/agent-timeline"
import AnalyticsErrors from "./errors/analytics-errors"
import AgentKnowledge from "./knowledge/agent-knowledge"
import AgentTraining from "./training/agent-training"
import AgentCalendar from "./calendar/agent-calendar"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import {
  Drawer,
  DrawerContent,
  DrawerTrigger,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"

import StartStopButton from "@/features/agent/start-stop-button"
import MobileStatusBadge from "@/features/agent/agent-card/mobile-status-badge"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import { Separator } from "@/components/ui/separator"
import AgentAnalytics from "./analytics/agent-analytics"

export default function AnalyticsTabSelector() {
  const { activeTab, setActiveTab, errorData, agentData } = useAgentAnalytics()
  const tabContainerRef = useRef<HTMLDivElement>(null)
  const tabIndicatorRef = useRef<HTMLDivElement>(null)
  const [startTime, setStartTime] = useState<number>(Date.now())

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
      onValueChange={(value) => {
        // Track time spent on previous tab
        const timeSpent = Date.now() - startTime
        if (agentData?.id) {
          trackAnalyticsViewed(
            activeTab === "actions"
              ? "timeline"
              : activeTab === "settings"
                ? "metrics"
                : activeTab === "errors"
                  ? "errors"
                  : activeTab === "training"
                    ? "training"
                    : activeTab === "knowledge"
                      ? "knowledge"
                      : "timeline",
            agentData.id,
            Math.floor(timeSpent / 1000),
          )
        }

        setActiveTab(
          value as "actions" | "settings" | "errors" | "training" | "knowledge" | "calendar",
        )
        setStartTime(Date.now())
      }}
    >
      <Tabs.List
        ref={tabContainerRef}
        className="relative flex items-center gap-2 border-b px-2 py-2 max-md:hidden"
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
        <Tabs.Trigger value="calendar" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <CalendarIcon className="size-5" />
            Calendar
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="knowledge" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <BookOpenIcon className="size-5" />
            Knowledge
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="training" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <BrainIcon className="size-5" />
            Evolution
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="analytics" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <ChartBarIcon className="size-5" />
            Analytics
          </span>
        </Tabs.Trigger>
        <Tabs.Trigger value="settings" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <SettingsIcon className="size-5" />
            Settings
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
      </Tabs.List>
      <MobileTabSelector />
      <Tabs.Content value="actions">
        <AgentTimeline />
      </Tabs.Content>
      <Tabs.Content value="knowledge">
        <AgentKnowledge />
      </Tabs.Content>
      <Tabs.Content value="training">
        <AgentTraining />
      </Tabs.Content>
      <Tabs.Content value="analytics">
        <AgentAnalytics />
      </Tabs.Content>
      <Tabs.Content value="settings" className="p-4">
        <AgentSettings />
      </Tabs.Content>
      <Tabs.Content value="errors">
        <AnalyticsErrors />
      </Tabs.Content>
      <Tabs.Content value="calendar">
        <AgentCalendar />
      </Tabs.Content>
    </Tabs.Root>
  )
}

const tabMap = {
  actions: "Actions",
  settings: "Settings",
  errors: "Logs",
  training: "Evolution",
  knowledge: "Knowledge",
  calendar: "Calendar",
  analytics: "Analytics",
}

const MobileTabSelector = () => {
  const { agentData, activeTab, setActiveTab, errorData, user } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const barRef = useRef<HTMLDivElement>(null)
  const lastTop = useRef(0)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  useEffect(() => {
    // when bar ref is 55px from the top of the screen, set isExpanded to true

    const handleScroll = () => {
      if (barRef.current) {
        if (lastTop.current !== barRef.current.offsetTop) {
          setIsExpanded(true)
        } else {
          setIsExpanded(false)
        }
        lastTop.current = barRef.current.offsetTop
      }
    }

    document.addEventListener("scroll", handleScroll)

    return () => {
      document.removeEventListener("scroll", handleScroll)
    }
  }, [])

  const status = agentStatus?.find((status) => status.id === agentData?.id)?.status ?? "stopped"

  return (
    <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
      <div
        id="analytics-mobile-header"
        ref={barRef}
        className={`sticky top-0 left-0 z-50 flex items-center justify-between border-b py-2 transition-all duration-150 md:hidden ${
          isExpanded
            ? "bg-background -ml-2 w-[calc(100%+1rem)] px-4 shadow-sm"
            : "bg-background-elevated w-full rounded-t-lg px-2 shadow-none"
        }`}
      >
        <div className="flex items-center gap-1">
          <div
            className={`mr-1 transition-all duration-150 ${!isExpanded || isDrawerOpen ? "translate-y-1.25 opacity-0" : "opacity-100 delay-25"}`}
          >
            <MobileStatusBadge status={status} />
          </div>
          <span
            className={`text-muted-foreground text-sm transition-all duration-150 ${!isExpanded || isDrawerOpen ? "translate-y-1.25 opacity-0" : "opacity-100 delay-50"}`}
          >
            {agentData?.name || "Agent"}
          </span>
          <ChevronRightIcon
            className={`size-3 transition-all duration-150 ${!isExpanded || isDrawerOpen ? "translate-y-1.25 opacity-0" : "opacity-100 delay-75"}`}
          />
          <span
            className={`text-foreground text-sm font-medium transition-all duration-150 ${!isExpanded || isDrawerOpen ? "translate-y-1.25 opacity-0" : "opacity-100 delay-100"}`}
          >
            {tabMap[activeTab as keyof typeof tabMap]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`transition-all duration-150 ${!isExpanded || isDrawerOpen ? "translate-y-1.25 opacity-0" : "opacity-100"}`}
          >
            <StartStopButton agent={agentData} />
          </div>

          <DrawerTrigger asChild>
            <Button variant="outline" size="icon" className="transition-all duration-200">
              <MoreVerticalIcon
                className={`size-4 transition-transform duration-200 ${isDrawerOpen ? "rotate-90" : ""}`}
              />
            </Button>
          </DrawerTrigger>
        </div>
      </div>
      <DrawerContent>
        <DrawerHeader>
          <span
            className="animate-pop-up-in flex items-center justify-between gap-2"
            style={{ animationDelay: "0.06s" }}
          >
            <div className="flex flex-col gap-1">
              <DrawerTitle className="text-2xl font-medium">
                {agentData?.name || "Agent"}
              </DrawerTitle>
              <StatusBadge status={status} />
            </div>

            <StartStopButton agent={agentData} />
          </span>
          <DrawerDescription className="sr-only">
            Select a tab to navigate to different sections of the agent management panel
          </DrawerDescription>
        </DrawerHeader>
        <div className="animate-pop-up-in px-4" style={{ animationDelay: "0.09s" }}>
          <Separator />
        </div>
        <div className="flex flex-col p-4">
          <button
            onClick={() => {
              setActiveTab("actions")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "actions"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.12s",
            }}
          >
            <ListIcon className="size-5" />
            <span className="font-medium">Actions</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("calendar")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "calendar"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.15s",
            }}
          >
            <CalendarIcon className="size-5" />
            <span className="font-medium">Calendar</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("knowledge")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "knowledge"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.18s",
            }}
          >
            <BookOpenIcon className="size-5" />
            <span className="font-medium">Knowledge</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("analytics")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "analytics"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.18s",
            }}
          >
            <ChartBarIcon className="size-5" />
            <span className="font-medium">Analytics</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("training")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "training"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.21s",
            }}
          >
            <BrainIcon className="size-5" />
            <span className="font-medium">Evolution</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("settings")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "settings"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.24s",
            }}
          >
            <SettingsIcon className="size-5" />
            <span className="font-medium">Settings</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("errors")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "errors"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.27s",
            }}
          >
            <LogsIcon className="size-5" />
            <span className="font-medium">Logs</span>
            {errorData && errorData.errorCount && errorData.errorCount > 0 ? (
              <span className="bg-destructive-background text-destructive-foreground border-destructive-border ml-auto flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs font-medium">
                <AlertTriangleIcon className="size-2.5" />
                {errorData.errorCount}
              </span>
            ) : null}
          </button>
        </div>
        <div className="animate-pop-up-in mt-12 px-4" style={{ animationDelay: "0.3s" }}>
          <Separator />
        </div>
        <div className="animate-pop-up-in p-4" style={{ animationDelay: "0.33s" }}></div>
      </DrawerContent>
    </Drawer>
  )
}
