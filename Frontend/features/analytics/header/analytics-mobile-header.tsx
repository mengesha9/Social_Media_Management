"use client"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Tabs, tabs, useAgentAnalytics } from "@/context/analytics-provider"
import {
  ArrowUpTrayIcon,
  ChatBubbleLeftRightIcon,
  Cog6ToothIcon,
  FunnelIcon,
  HeartIcon,
  ListBulletIcon,
} from "@heroicons/react/24/outline"
import React, { useEffect, useRef, useState } from "react"

// !! make sure to update this if you change the height of the main nav
const MAIN_NAV_HEIGHT_PX = 55

export default function AnalyticsMobileHeader() {
  const { agentData, user, activeTab, setActiveTab } = useAgentAnalytics()
  const { agentStatus, handleStartAgent, handleStopAgent, isLoading } =
    useAgentStatus()
  const [isShrunk, setIsShrunk] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)

  // an effect that triggers on scroll
  useEffect(() => {
    const handleScroll = () => {
      if (navRef.current) {
        if (navRef.current.getBoundingClientRect().top <= MAIN_NAV_HEIGHT_PX) {
          setIsShrunk(true)
        } else {
          setIsShrunk(false)
        }
      }
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const statusLoading = isLoading === "all" || isLoading.includes(agentData.id)
  const isRunning = !!agentStatus.find((status) => status === agentData.id)

  const tabListIcons = {
    All: <ListBulletIcon className="h-5 w-5" />,
    Posts: <ArrowUpTrayIcon className="h-5 w-5" />,
    Replies: <ChatBubbleLeftRightIcon className="h-5 w-5" />,
    Interactions: <HeartIcon className="h-5 w-5" />,
    Permissions: <Cog6ToothIcon className="h-5 w-5" />,
  }

  return (
    <div className="relative -mx-2">
      <div
        ref={navRef}
        className="pointer-events-none h-17.25 border-b opacity-0"
      />
      <div
        style={{
          transition: "padding .15s ease-in-out",
        }}
        className={`${isShrunk ? "fixed top-13.75 py-2" : "absolute top-0 py-4"} bg-background left-0 z-10 w-full border-b px-4`}
      >
        <nav className="flex justify-between gap-2">
          <div></div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <Select
                value={activeTab}
                onValueChange={(value) => setActiveTab(value as Tabs)}
              >
                <SelectTrigger
                  className={`${isShrunk ? "!h-7 !py-1" : "!h-9 !py-2"} bg-background border shadow-sm`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tabs.map((tab) => (
                    <SelectItem key={tab} value={tab}>
                      {tabListIcons[tab as keyof typeof tabListIcons]}
                      {tab}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className={`${isShrunk ? "h-7" : "h-9"}`} variant="outline">
              <FunnelIcon className="h-4 w-4" />
              Filter
            </Button>
          </div>
        </nav>
      </div>
    </div>
  )
}
