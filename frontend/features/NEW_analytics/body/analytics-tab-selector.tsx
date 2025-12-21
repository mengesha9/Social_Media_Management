"use client"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { trackAnalyticsViewed } from "@/lib/posthog-product-events"
import * as Tabs from "@radix-ui/react-tabs"
import {
  CalendarIcon,
  ImageIcon,
  ListIcon,
  MailIcon,
  MessageCircleIcon,
  MoreVerticalIcon,
  SettingsIcon,
  TrendingUpIcon,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useAgentAnalytics, type AgentTab } from "../analytics-provider"
import AgentCalendar from "./calendar/agent-calendar"
import AgentMedia from "./media/agent-media"
import AgentSettings from "./settings/agent-settings"
import AgentTimeline from "./timeline/agent-timeline"
import AgentTraining from "./training/agent-training"

import { Separator } from "@/components/ui/separator"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import StartStopButton from "@/features/agent/start-stop-button"
import AgentAnalytics from "./analytics/agent-analytics"
import AgentDMs from "./dms/agent-dms"
import AgentFeedback from "./feedback/agent-feedback"
import AgentGrowth from "./growth/agent-growth"
import AgentLeads from "./leads/agent-leads"
import FilterDropdown from "./timeline/filters/filter-dropdown"

export default function AnalyticsTabSelector() {
  const { activeTab, setActiveTab, agentData } = useAgentAnalytics()
  const { user } = useAgentStatus()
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
          const currentView =
            activeTab === "actions"
              ? "timeline"
              : activeTab === "settings"
                ? "metrics"
                : activeTab === "training"
                  ? "training"
                  : activeTab === "feedback"
                    ? "feedback"
                    : "timeline"

          trackAnalyticsViewed(currentView, agentData.id, Math.floor(timeSpent / 1000))
        }

        setActiveTab(value as AgentTab)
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
        {user.agencyRole?.role === "viewer" ? (
          <></>
        ) : (
          <>
            <Tabs.Trigger value="calendar" asChild>
              <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                <CalendarIcon className="size-5" />
                Calendar
              </span>
            </Tabs.Trigger>
            {agentData.client === "twitter" && (
              <>
                <Tabs.Trigger value="growth" asChild>
                  <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                    <TrendingUpIcon className="size-5" />
                    Growth
                  </span>
                </Tabs.Trigger>
                <Tabs.Trigger value="dms" asChild>
                  <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                    <MailIcon className="size-5" />
                    DMs
                  </span>
                </Tabs.Trigger>
              </>
            )}
            <Tabs.Trigger value="media" asChild>
              <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                <ImageIcon className="size-5" />
                Media
              </span>
            </Tabs.Trigger>
            <Tabs.Trigger value="feedback" asChild>
              <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                <MessageCircleIcon className="size-5" />
                Feedback
              </span>
            </Tabs.Trigger>
            <Tabs.Trigger value="settings" asChild>
              <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
                <SettingsIcon className="size-5" />
                Settings
              </span>
            </Tabs.Trigger>
          </>
        )}
        {/* Moved to Knowledge tab under Agents */}
        {/* <Tabs.Trigger value="training" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <BrainIcon className="size-5" />
            Evolution
          </span>
        </Tabs.Trigger> */}
        {/* Temporarily disabled - Analytics tab */}
        {/* <Tabs.Trigger value="analytics" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <ChartBarIcon className="size-5" />
            Analytics
          </span>
        </Tabs.Trigger> */}
        {/* Moved to main dashboard navigation */}
        {/* <Tabs.Trigger value="leads" asChild>
          <span className="data-[state=active]:text-foreground text-muted-foreground hover:text-foreground relative z-10 flex cursor-pointer items-center gap-1 px-4 py-2 text-lg font-medium">
            <UsersIcon className="size-5" />
            Leads
          </span>
        </Tabs.Trigger> */}
        <div className="ml-auto">
          <FilterDropdown />
        </div>
      </Tabs.List>
      <MobileTabSelector />
      <Tabs.Content value="actions">
        <AgentTimeline />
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
      <Tabs.Content value="calendar">
        <AgentCalendar />
      </Tabs.Content>
      <Tabs.Content value="leads">
        <AgentLeads />
      </Tabs.Content>
      <Tabs.Content value="media">
        <AgentMedia />
      </Tabs.Content>
      <Tabs.Content value="growth">
        <AgentGrowth />
      </Tabs.Content>
      <Tabs.Content value="feedback">
        <AgentFeedback />
      </Tabs.Content>
      {agentData.client === "twitter" && (
        <Tabs.Content value="dms">
          <AgentDMs />
        </Tabs.Content>
      )}
    </Tabs.Root>
  )
}

const tabMap = {
  actions: "Actions",
  settings: "Settings",
  training: "Evolution",
  calendar: "Calendar",
  analytics: "Analytics",
  leads: "Leads",
  media: "Media",
  growth: "Growth",
  feedback: "Feedback",
  errors: "Errors",
  knowledge: "Knowledge",
  dms: "DMs",
}

const MobileTabSelector = () => {
  const { agentData, activeTab, setActiveTab, user } = useAgentAnalytics()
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

  const status = agentStatus?.find((status) => status.id === agentData?.id)?.status ?? "starting"

  return (
    <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
      <div
        id="analytics-mobile-header"
        ref={barRef}
        className={`sticky top-0 left-0 z-50 flex items-center justify-between border-b py-2 transition-all duration-150 md:hidden ${
          isExpanded
            ? "bg-background w-full px-3 shadow-sm"
            : "bg-background-elevated w-full rounded-t-lg px-2 shadow-none"
        }`}
      >
        <div className="flex-1" /> {/* Spacer to push menu to the right */}
        {/* Menu button on the right */}
        <DrawerTrigger asChild>
          <Button variant="outline" size="icon" className="h-8 w-8 transition-all duration-200">
            <MoreVerticalIcon
              className={`size-3.5 transition-transform duration-200 ${isDrawerOpen ? "rotate-90" : ""}`}
            />
          </Button>
        </DrawerTrigger>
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
          {agentData.client === "twitter" && (
            <>
              <button
                onClick={() => {
                  setActiveTab("growth")
                  setIsDrawerOpen(false)
                }}
                className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
                  activeTab === "growth"
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
                style={{
                  animationDelay: "0.165s",
                }}
              >
                <TrendingUpIcon className="size-5" />
                <span className="font-medium">Growth</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab("dms")
                  setIsDrawerOpen(false)
                }}
                className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
                  activeTab === "dms"
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
                style={{
                  animationDelay: "0.18s",
                }}
              >
                <MailIcon className="size-5" />
                <span className="font-medium">DMs</span>
              </button>
            </>
          )}
          <button
            onClick={() => {
              setActiveTab("media")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "media"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.18s",
            }}
          >
            <ImageIcon className="size-5" />
            <span className="font-medium">Media</span>
          </button>
          <button
            onClick={() => {
              setActiveTab("feedback")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "feedback"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.21s",
            }}
          >
            <MessageCircleIcon className="size-5" />
            <span className="font-medium">Feedback</span>
          </button>
          {/* Temporarily disabled - Analytics tab */}
          {/* <button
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
          </button> */}

          {/* Moved to Knowledge tab under Agents */}
          {/* <button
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
              animationDelay: "0.24s",
            }}
          >
            <BrainIcon className="size-5" />
            <span className="font-medium">Evolution</span>
          </button> */}
          {/* Moved to main dashboard navigation */}
          {/* <button
            onClick={() => {
              setActiveTab("leads")
              setIsDrawerOpen(false)
            }}
            className={`animate-pop-up-in flex items-center gap-3 rounded-md px-4 py-3 text-left transition-colors ${
              activeTab === "leads"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            }`}
            style={{
              animationDelay: "0.27s",
            }}
          >
            <UsersIcon className="size-5" />
            <span className="font-medium">Leads</span>
          </button> */}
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
              animationDelay: "0.3s",
            }}
          >
            <SettingsIcon className="size-5" />
            <span className="font-medium">Settings</span>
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
